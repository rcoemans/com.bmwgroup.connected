'use strict';

import Homey from 'homey';
import { CarDataProvider } from '../providers/cardata-provider';
import { ConnectedDriveProvider } from '../providers/connecteddrive-provider';
import { CapabilityRouter } from '../router/capability-router';
import { Logger } from '../utils/logger';
import { Cache } from '../utils/cache';
import { VehicleSnapshot, ProviderMode, ProviderName, CommandResult } from '../models/vehicle';

export class VehicleService {
  private app: Homey.App;
  private logger: Logger;
  private cardataProvider: CarDataProvider;
  private connectedDriveProvider: ConnectedDriveProvider;
  private router: CapabilityRouter;
  private snapshotCache: Cache<Partial<VehicleSnapshot>>;

  constructor(app: Homey.App) {
    this.app = app;
    this.logger = new Logger(app, 'VehicleService');
    this.cardataProvider = new CarDataProvider(app, new Logger(app, 'CarData'));
    this.connectedDriveProvider = new ConnectedDriveProvider(app, new Logger(app, 'ConnectedDrive'));
    this.router = new CapabilityRouter(
      this.cardataProvider,
      this.connectedDriveProvider,
      this.logger,
    );
    this.snapshotCache = new Cache<Partial<VehicleSnapshot>>(300_000); // 5 min cache
  }

  async authenticate(credentials: Record<string, string>): Promise<boolean> {
    const [cardataOk, cdOk] = await Promise.all([
      this.cardataProvider.authenticate(credentials).catch(() => false),
      this.connectedDriveProvider.authenticate(credentials).catch(() => false),
    ]);
    return cardataOk || cdOk;
  }

  async restoreSession(): Promise<boolean> {
    const [cardataOk, cdOk] = await Promise.all([
      this.cardataProvider.restoreSession().catch(() => false),
      this.connectedDriveProvider.restoreSession().catch(() => false),
    ]);
    this.logger.info(`Session restore: CarData=${cardataOk}, ConnectedDrive=${cdOk}`);
    return cardataOk || cdOk;
  }

  async listVehicles(): Promise<import('../providers/base-provider').VehicleListItem[]> {
    const [cardataList, cdList] = await Promise.all([
      this.cardataProvider.listVehicles().catch(() => []),
      this.connectedDriveProvider.listVehicles().catch(() => []),
    ]);

    // Merge: prefer ConnectedDrive metadata, deduplicate by VIN
    const byVin = new Map<string, import('../providers/base-provider').VehicleListItem>();
    for (const v of cardataList) { byVin.set(v.vin, v); }
    for (const v of cdList) { byVin.set(v.vin, v); }
    return Array.from(byVin.values());
  }

  async getSnapshot(
    vin: string,
    mode: ProviderMode,
    preferredReadProvider: ProviderName = 'cardata',
    forceRefresh = false,
  ): Promise<Partial<VehicleSnapshot>> {
    const cacheKey = `snapshot:${vin}`;

    if (!forceRefresh) {
      const cached = this.snapshotCache.get(cacheKey);
      if (cached) {
        this.logger.debug(`Returning cached snapshot for ${vin}`);
        return cached;
      }
    }

    const snapshot = await this.router.getSnapshot(vin, mode, preferredReadProvider);
    this.snapshotCache.set(cacheKey, snapshot);
    return snapshot;
  }

  async executeCommand(
    vin: string,
    command: string,
    params?: Record<string, unknown>,
  ): Promise<CommandResult> {
    return this.connectedDriveProvider.executeCommand(vin, command, params);
  }

  getCarDataProvider(): CarDataProvider {
    return this.cardataProvider;
  }

  getConnectedDriveProvider(): ConnectedDriveProvider {
    return this.connectedDriveProvider;
  }

  getRouter(): CapabilityRouter {
    return this.router;
  }

  getProviderHealth(): Record<string, unknown> {
    return {
      cardata: this.cardataProvider.getHealth(),
      connecteddrive: this.connectedDriveProvider.getHealth(),
    };
  }
}
