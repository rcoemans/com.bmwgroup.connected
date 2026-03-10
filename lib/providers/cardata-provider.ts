'use strict';

import { VehicleSnapshot, ProviderName } from '../models/vehicle';
import { BaseProvider, VehicleListItem } from './base-provider';
import { Logger } from '../utils/logger';
import { BmwOAuth } from '../auth/bmw-oauth';
import { TokenStore } from '../auth/token-store';
import { httpRequest, parseJsonSafe } from '../utils/http';
import { CARDATA_CONFIG } from '../constants';
import { CarDataVehicle, CarDataTelemetry, CarDataPosition } from '../models/api-types';
import { normalizeVehicleList, normalizeTelemetry } from '../normalizers/cardata-normalizer';
import { Cache } from '../utils/cache';

import Homey from 'homey';

export class CarDataProvider extends BaseProvider {

  private oauth: BmwOAuth;
  private tokenStore: TokenStore;
  private vehicleCache: Cache<CarDataVehicle>;

  constructor(app: Homey.App, logger: Logger) {
    super(logger, 300_000); // 5 min base interval
    this.tokenStore = new TokenStore(app, 'cardata');
    this.oauth = new BmwOAuth(this.tokenStore, logger);
    this.vehicleCache = new Cache<CarDataVehicle>(3_600_000); // 1 hr
  }

  get name(): ProviderName {
    return 'cardata';
  }

  getOAuth(): BmwOAuth {
    return this.oauth;
  }

  async authenticate(credentials: Record<string, string>): Promise<boolean> {
    try {
      this.logger.info('Authenticating with BMW CarData...');

      const { username, password, region } = credentials;
      if (!username || !password) {
        this.logger.error('CarData: missing username or password');
        return false;
      }

      if (region) {
        this.oauth.setRegion(region as any);
      }

      const success = await this.oauth.authenticate(username, password);
      this.health.authenticated = success;

      if (success) {
        this.markSuccess();
        this.logger.info('CarData authentication successful');
      } else {
        this.markFailure('Authentication returned false');
      }

      return success;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error('CarData authentication failed:', message);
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
      this.logger.warn('CarData: not authenticated, cannot list vehicles');
      return [];
    }

    try {
      const token = await this.oauth.getValidAccessToken();
      if (!token) {
        this.health.authenticated = false;
        return [];
      }

      const url = `${CARDATA_CONFIG.apiBase}${CARDATA_CONFIG.apiPaths.vehicles}`;
      const response = await httpRequest(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
      });

      if (response.statusCode === 401) {
        this.health.authenticated = false;
        this.markFailure('Unauthorized');
        return [];
      }

      if (response.statusCode !== 200) {
        this.markFailure(`HTTP ${response.statusCode}`);
        return [];
      }

      const vehicles = parseJsonSafe<CarDataVehicle[]>(response.body);
      if (!vehicles || !Array.isArray(vehicles)) {
        this.markFailure('Invalid vehicle list response');
        return [];
      }

      // Cache vehicle metadata
      for (const v of vehicles) {
        this.vehicleCache.set(v.vin, v);
      }

      this.markSuccess();
      return normalizeVehicleList(vehicles);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error('CarData listVehicles failed:', message);
      return [];
    }
  }

  async getVehicleSnapshot(vin: string): Promise<Partial<VehicleSnapshot> | null> {
    if (!this.health.authenticated) {
      return null;
    }

    if (!this.rateLimiter.canProceed()) {
      this.logger.debug('CarData: rate limited, skipping snapshot request');
      return null;
    }

    try {
      const token = await this.oauth.getValidAccessToken();
      if (!token) {
        this.health.authenticated = false;
        return null;
      }

      // Fetch telemetry and position in parallel
      const telemetryUrl = `${CARDATA_CONFIG.apiBase}${CARDATA_CONFIG.apiPaths.telemetry.replace('{vin}', vin)}`;
      const positionUrl = `${CARDATA_CONFIG.apiBase}${CARDATA_CONFIG.apiPaths.position.replace('{vin}', vin)}`;

      const authHeaders = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
      };

      const [telemetryRes, positionRes] = await Promise.all([
        httpRequest(telemetryUrl, { headers: authHeaders }),
        httpRequest(positionUrl, { headers: authHeaders }).catch(() => null),
      ]);

      if (telemetryRes.statusCode === 401) {
        this.health.authenticated = false;
        this.markFailure('Unauthorized');
        return null;
      }

      if (telemetryRes.statusCode !== 200) {
        this.markFailure(`HTTP ${telemetryRes.statusCode}`);
        return null;
      }

      const telemetry = parseJsonSafe<CarDataTelemetry>(telemetryRes.body);
      if (!telemetry) {
        this.markFailure('Invalid telemetry response');
        return null;
      }

      const position = positionRes && positionRes.statusCode === 200
        ? parseJsonSafe<CarDataPosition>(positionRes.body)
        : null;

      // Get cached vehicle metadata or use minimal fallback
      const vehicleMeta = this.vehicleCache.get(vin) ?? { vin };

      this.markSuccess();
      return normalizeTelemetry(vin, vehicleMeta, telemetry, position);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.markFailure(message);
      this.logger.error(`CarData getVehicleSnapshot(${vin}) failed:`, message);
      return null;
    }
  }
}
