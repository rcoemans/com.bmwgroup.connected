'use strict';

import { ProviderMode, ProviderName, VehicleSnapshot } from '../models/vehicle';
import { CarDataProvider } from '../providers/cardata-provider';
import { ConnectedDriveProvider } from '../providers/connecteddrive-provider';
import { Logger } from '../utils/logger';

interface FieldResult {
  value: unknown;
  provider: ProviderName | null;
}

const CONNECTEDDRIVE_PREFERRED_FIELDS = new Set([
  'doorsLocked',
  'doorOpen',
  'windowOpen',
  'hoodOpen',
  'trunkOpen',
  'climateActive',
  'engineRunning',
]);

export class CapabilityRouter {
  private cardata: CarDataProvider;
  private connecteddrive: ConnectedDriveProvider;
  private logger: Logger;

  constructor(
    cardataProvider: CarDataProvider,
    connectedDriveProvider: ConnectedDriveProvider,
    logger: Logger,
  ) {
    this.cardata = cardataProvider;
    this.connecteddrive = connectedDriveProvider;
    this.logger = logger;
  }

  async getSnapshot(
    vin: string,
    mode: ProviderMode,
    preferredReadProvider: ProviderName = 'cardata',
  ): Promise<Partial<VehicleSnapshot>> {
    const providers = this.getProviderOrder(mode, preferredReadProvider);
    const merged: Partial<VehicleSnapshot> = {};
    const source: Record<string, ProviderName> = {};

    for (const providerName of providers) {
      const provider = providerName === 'cardata' ? this.cardata : this.connecteddrive;
      try {
        const snapshot = await provider.getVehicleSnapshot(vin);
        if (snapshot) {
          this.mergeSnapshot(merged, source, snapshot, providerName);
        }
      } catch (error) {
        this.logger.warn(`Provider ${providerName} failed for VIN ${vin}:`, error);
      }
    }

    merged.source = source;
    return merged;
  }

  private mergeSnapshot(
    target: Partial<VehicleSnapshot>,
    source: Record<string, ProviderName>,
    incoming: Partial<VehicleSnapshot>,
    providerName: ProviderName,
  ): void {
    const fields = Object.keys(incoming) as (keyof VehicleSnapshot)[];
    for (const field of fields) {
      if (field === 'source') continue;

      const incomingValue = incoming[field];
      if (incomingValue == null) continue;

      // Only overwrite if target doesn't have a value yet
      if ((target as Record<string, unknown>)[field] == null) {
        (target as Record<string, unknown>)[field] = incomingValue;
        source[field] = providerName;
      }
    }
  }

  private getProviderOrder(mode: ProviderMode, preferredReadProvider: ProviderName): ProviderName[] {
    if (mode === 'cardata') return ['cardata'];
    if (mode === 'connecteddrive') return ['connecteddrive'];

    // Hybrid mode: preferred provider first, then fallback
    if (preferredReadProvider === 'connecteddrive') {
      return ['connecteddrive', 'cardata'];
    }
    return ['cardata', 'connecteddrive'];
  }

  getProviders(): { cardata: CarDataProvider; connecteddrive: ConnectedDriveProvider } {
    return { cardata: this.cardata, connecteddrive: this.connecteddrive };
  }
}
