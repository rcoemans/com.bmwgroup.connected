'use strict';

export type Brand = 'bmw' | 'mini';
export type DriveTrain = 'ice' | 'phev' | 'bev' | 'unknown';
export type ProviderMode = 'cardata' | 'connecteddrive' | 'hybrid';
export type ProviderName = 'cardata' | 'connecteddrive';

export interface VehicleLocation {
  latitude: number;
  longitude: number;
  heading?: number | null;
  timestamp?: string | null;
}

export interface VehicleSnapshot {
  vin: string;
  brand: Brand;
  name: string;
  model: string;
  bodyType?: string | null;
  driveTrain: DriveTrain;
  odometerKm: number | null;
  fuelPercent: number | null;
  batteryPercent: number | null;
  remainingRangeKm: number | null;
  remainingElectricRangeKm: number | null;
  remainingFuelRangeKm: number | null;
  location: VehicleLocation | null;
  doorsLocked: boolean | null;
  doorOpen: boolean | null;
  windowOpen: boolean | null;
  hoodOpen: boolean | null;
  trunkOpen: boolean | null;
  charging: boolean | null;
  climateActive: boolean | null;
  engineRunning: boolean | null;
  lastUpdated: string;
  source: Record<string, ProviderName>;
}

export interface CommandResult {
  command: string;
  vin: string;
  provider: ProviderName;
  acceptedAt: string;
  status: 'pending' | 'succeeded' | 'failed';
  correlationId: string;
  error?: string;
}

export interface ProviderHealth {
  authenticated: boolean;
  lastSuccess: string | null;
  lastError: string | null;
}

export interface VehicleDeviceData {
  brand: Brand;
  vin: string;
  providerMode: ProviderMode;
  preferredReadProvider: ProviderName;
  preferredCommandProvider: ProviderName;
  region: string;
  supportsRemoteLock: boolean;
  supportsRemoteFlash: boolean;
  supportsHorn: boolean;
  supportsClimate: boolean;
  supportsNavigationSend: boolean;
}

export function createEmptySnapshot(vin: string, brand: Brand): VehicleSnapshot {
  return {
    vin,
    brand,
    name: '',
    model: '',
    bodyType: null,
    driveTrain: 'unknown',
    odometerKm: null,
    fuelPercent: null,
    batteryPercent: null,
    remainingRangeKm: null,
    remainingElectricRangeKm: null,
    remainingFuelRangeKm: null,
    location: null,
    doorsLocked: null,
    doorOpen: null,
    windowOpen: null,
    hoodOpen: null,
    trunkOpen: null,
    charging: null,
    climateActive: null,
    engineRunning: null,
    lastUpdated: new Date().toISOString(),
    source: {},
  };
}
