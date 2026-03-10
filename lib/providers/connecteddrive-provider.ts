'use strict';

import { VehicleSnapshot, ProviderName, CommandResult } from '../models/vehicle';
import { BaseProvider, VehicleListItem } from './base-provider';
import { Logger } from '../utils/logger';
import { BmwOAuth } from '../auth/bmw-oauth';
import { TokenStore } from '../auth/token-store';
import { httpRequest, parseJsonSafe } from '../utils/http';
import { Region, BMW_REGIONS, MYBMW_API_PATHS, MYBMW_HEADERS, REMOTE_COMMANDS, COMMAND_FOLLOW_UP_DELAYS } from '../constants';
import { MyBmwVehicle, MyBmwVehicleState, MyBmwCommandResponse } from '../models/api-types';
import { normalizeVehicleList, normalizeVehicleState } from '../normalizers/connecteddrive-normalizer';
import { Cache } from '../utils/cache';
import Homey from 'homey';

export class ConnectedDriveProvider extends BaseProvider {

  private oauth: BmwOAuth;
  private tokenStore: TokenStore;
  private region: Region;
  private vehicleCache: Cache<MyBmwVehicle>;

  constructor(app: Homey.App, logger: Logger, region: Region = 'row') {
    super(logger, 120_000);
    this.region = region;
    this.tokenStore = new TokenStore(app, 'connecteddrive');
    this.oauth = new BmwOAuth(this.tokenStore, logger, region);
    this.vehicleCache = new Cache<MyBmwVehicle>(3_600_000);
  }

  get name(): ProviderName {
    return 'connecteddrive';
  }

  getOAuth(): BmwOAuth { return this.oauth; }

  setRegion(region: Region): void {
    this.region = region;
    this.oauth.setRegion(region);
  }

  private get apiBase(): string { return BMW_REGIONS[this.region].apiBase; }

  private async authHeaders(): Promise<Record<string, string> | null> {
    const token = await this.oauth.getValidAccessToken();
    if (!token) { this.health.authenticated = false; return null; }
    return { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json', ...MYBMW_HEADERS };
  }

  async authenticate(credentials: Record<string, string>): Promise<boolean> {
    try {
      this.logger.info('Authenticating with ConnectedDrive...');
      const { username, password, region } = credentials;
      if (!username || !password) {
        this.logger.error('ConnectedDrive: missing username or password');
        return false;
      }
      if (region) this.setRegion(region as Region);

      const success = await this.oauth.authenticate(username, password);
      this.health.authenticated = success;
      if (success) { this.markSuccess(); } else { this.markFailure('Auth returned false'); }
      return success;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error('ConnectedDrive authentication failed:', message);
      this.health.authenticated = false;
      return false;
    }
  }

  async restoreSession(): Promise<boolean> {
    const hasRefresh = await this.tokenStore.hasRefreshToken();
    if (!hasRefresh) return false;
    const refreshed = await this.oauth.refreshAccessToken();
    this.health.authenticated = refreshed;
    return refreshed;
  }

  async listVehicles(): Promise<VehicleListItem[]> {
    if (!this.health.authenticated) {
      this.logger.warn('ConnectedDrive: not authenticated, cannot list vehicles');
      return [];
    }

    try {
      const headers = await this.authHeaders();
      if (!headers) return [];

      const url = `${this.apiBase}${MYBMW_API_PATHS.vehicles}`;
      const response = await httpRequest(url, { headers });

      if (response.statusCode === 401 || response.statusCode === 403) {
        this.health.authenticated = false;
        this.markFailure('Unauthorized');
        return [];
      }
      if (response.statusCode !== 200) {
        this.markFailure(`HTTP ${response.statusCode}`);
        return [];
      }

      const vehicles = parseJsonSafe<MyBmwVehicle[]>(response.body);
      if (!vehicles || !Array.isArray(vehicles)) {
        this.markFailure('Invalid vehicle list response');
        return [];
      }

      for (const v of vehicles) { this.vehicleCache.set(v.vin, v); }
      this.markSuccess();
      return normalizeVehicleList(vehicles);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error('ConnectedDrive listVehicles failed:', message);
      return [];
    }
  }

  async getVehicleSnapshot(vin: string): Promise<Partial<VehicleSnapshot> | null> {
    if (!this.health.authenticated) return null;

    if (!this.rateLimiter.canProceed()) {
      this.logger.debug('ConnectedDrive: rate limited, skipping snapshot request');
      return null;
    }

    try {
      const headers = await this.authHeaders();
      if (!headers) return null;

      const url = `${this.apiBase}${MYBMW_API_PATHS.vehicleState.replace('{vin}', vin)}`;
      const response = await httpRequest(url, { headers });

      if (response.statusCode === 401 || response.statusCode === 403) {
        this.health.authenticated = false;
        this.markFailure('Unauthorized');
        return null;
      }
      if (response.statusCode !== 200) {
        this.markFailure(`HTTP ${response.statusCode}`);
        return null;
      }

      const state = parseJsonSafe<MyBmwVehicleState>(response.body);
      if (!state) { this.markFailure('Invalid vehicle state response'); return null; }

      const vehicleMeta = this.vehicleCache.get(vin) ?? { vin, model: '', brand: 'BMW' };
      this.markSuccess();
      return normalizeVehicleState(vin, vehicleMeta, state);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error(`ConnectedDrive getVehicleSnapshot(${vin}) failed:`, message);
      return null;
    }
  }

  async executeCommand(vin: string, command: string, params?: Record<string, unknown>): Promise<CommandResult> {
    const correlationId = `cmd_${Date.now()}`;
    const result: CommandResult = {
      command,
      vin,
      provider: 'connecteddrive',
      acceptedAt: new Date().toISOString(),
      status: 'failed',
      correlationId,
    };

    if (!this.health.authenticated) {
      result.error = 'Not authenticated';
      return result;
    }

    try {
      const headers = await this.authHeaders();
      if (!headers) { result.error = 'Failed to obtain auth token'; return result; }

      const apiCommand = REMOTE_COMMANDS[command as keyof typeof REMOTE_COMMANDS];
      if (!apiCommand) { result.error = `Unknown command: ${command}`; return result; }

      const url = `${this.apiBase}${MYBMW_API_PATHS.remoteCommand
        .replace('{vin}', vin)
        .replace('{command}', apiCommand)}`;

      this.logger.info(`ConnectedDrive: executing '${command}' (${apiCommand}) for VIN ${vin}`);

      let body: string | undefined;
      if (command === 'sendDestination' && params) {
        body = JSON.stringify({
          poi: { lat: params.latitude, lon: params.longitude, name: params.label ?? 'Destination' },
        });
        headers['Content-Type'] = 'application/json';
      }

      const response = await httpRequest(url, { method: 'POST', headers, body });

      if (response.statusCode === 401 || response.statusCode === 403) {
        this.health.authenticated = false;
        result.error = 'Unauthorized';
        return result;
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        result.error = `HTTP ${response.statusCode}: ${response.body}`;
        this.markFailure(result.error);
        return result;
      }

      const cmdResponse = parseJsonSafe<MyBmwCommandResponse>(response.body);
      result.status = 'pending';
      result.correlationId = cmdResponse?.eventId ?? correlationId;

      // Poll for command completion
      this.pollCommandStatus(vin, result.correlationId, result).catch((err) => {
        this.logger.warn(`Command status polling error: ${err}`);
      });

      this.markSuccess();
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      result.error = message;
      this.logger.error(`ConnectedDrive command '${command}' failed:`, message);
      return result;
    }
  }

  private async pollCommandStatus(vin: string, eventId: string, result: CommandResult): Promise<void> {
    for (const delay of COMMAND_FOLLOW_UP_DELAYS) {
      await new Promise((resolve) => setTimeout(resolve, delay));

      try {
        const headers = await this.authHeaders();
        if (!headers) break;

        const url = `${this.apiBase}${MYBMW_API_PATHS.commandStatus
          .replace('{vin}', vin)
          .replace('{eventId}', eventId)}`;

        const response = await httpRequest(url, { headers });
        if (response.statusCode !== 200) continue;

        const status = parseJsonSafe<{ eventStatus?: string }>(response.body);
        if (!status?.eventStatus) continue;

        const s = status.eventStatus.toUpperCase();
        if (s === 'EXECUTED' || s === 'SUCCEEDED') {
          result.status = 'succeeded';
          this.logger.info(`Command ${eventId} succeeded`);
          return;
        } else if (s === 'ERROR' || s === 'FAILED') {
          result.status = 'failed';
          this.logger.warn(`Command ${eventId} failed`);
          return;
        }
        // Still PENDING — continue polling
      } catch {
        // Ignore polling errors, continue
      }
    }

    this.logger.debug(`Command ${eventId} polling completed without final status`);
  }
}
