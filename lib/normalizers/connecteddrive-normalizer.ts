'use strict';

import { MyBmwVehicle, MyBmwVehicleState } from '../models/api-types';
import { VehicleSnapshot, Brand, DriveTrain, VehicleLocation } from '../models/vehicle';
import { VehicleListItem } from '../providers/base-provider';

function parseBrand(raw?: string): Brand {
  if (!raw) return 'bmw';
  const lower = raw.toLowerCase();
  if (lower.includes('mini')) return 'mini';
  return 'bmw';
}

function parseDriveTrain(raw?: string): DriveTrain {
  if (!raw) return 'unknown';
  const lower = raw.toLowerCase();
  if (lower.includes('bev') || lower === 'electric') return 'bev';
  if (lower.includes('phev') || lower.includes('plugin') || lower.includes('hybrid_electric')) return 'phev';
  if (lower.includes('combustion') || lower.includes('ice') || lower.includes('conventional')) return 'ice';
  return 'unknown';
}

function isDoorOpen(state?: string): boolean {
  if (!state) return false;
  const lower = state.toLowerCase();
  return lower === 'open' || lower === 'intermediate' || lower === 'invalid';
}

function isWindowOpen(state?: string): boolean {
  if (!state) return false;
  const lower = state.toLowerCase();
  return lower === 'open' || lower === 'intermediate';
}

export function normalizeVehicleList(vehicles: MyBmwVehicle[]): VehicleListItem[] {
  return vehicles.map((v) => ({
    vin: v.vin,
    brand: v.attributes?.brand ?? v.brand ?? 'BMW',
    model: v.attributes?.model ?? v.model ?? 'Unknown',
    name: `${v.attributes?.brand ?? v.brand ?? 'BMW'} ${v.attributes?.model ?? v.model ?? v.vin}`,
    driveTrain: v.attributes?.driveTrain ?? v.driveTrain ?? 'unknown',
  }));
}

export function normalizeVehicleState(
  vin: string,
  vehicle: MyBmwVehicle,
  state: MyBmwVehicleState,
): Partial<VehicleSnapshot> {
  const snapshot: Partial<VehicleSnapshot> = {
    vin,
    brand: parseBrand(vehicle.attributes?.brand ?? vehicle.brand),
    name: `${vehicle.attributes?.brand ?? vehicle.brand ?? 'BMW'} ${vehicle.attributes?.model ?? vehicle.model ?? ''}`.trim(),
    model: vehicle.attributes?.model ?? vehicle.model ?? '',
    bodyType: vehicle.attributes?.bodyType ?? vehicle.bodyType ?? null,
    driveTrain: parseDriveTrain(vehicle.attributes?.driveTrain ?? vehicle.driveTrain),
  };

  // Mileage / odometer
  if (state.currentMileage?.mileage != null) {
    snapshot.odometerKm = state.currentMileage.mileage;
  }

  // Fuel
  if (state.combustionFuelLevel?.remainingFuelPercent != null) {
    snapshot.fuelPercent = state.combustionFuelLevel.remainingFuelPercent;
  }
  if (state.combustionFuelLevel?.range != null) {
    snapshot.remainingFuelRangeKm = state.combustionFuelLevel.range;
  }

  // Electric
  if (state.electricChargingState?.chargingLevelPercent != null) {
    snapshot.batteryPercent = state.electricChargingState.chargingLevelPercent;
  }
  if (state.electricChargingState?.range != null) {
    snapshot.remainingElectricRangeKm = state.electricChargingState.range;
  }
  if (state.electricChargingState?.isChargerConnected != null) {
    snapshot.charging = state.electricChargingState.chargingStatus === 'CHARGING';
  }

  // Combined range
  const fuelRange = snapshot.remainingFuelRangeKm ?? 0;
  const electricRange = snapshot.remainingElectricRangeKm ?? 0;
  if (fuelRange > 0 || electricRange > 0) {
    snapshot.remainingRangeKm = fuelRange + electricRange;
  }

  // Doors
  const doors = state.doorsState;
  if (doors) {
    const secState = doors.combinedSecurityState?.toLowerCase();
    if (secState) {
      snapshot.doorsLocked = secState === 'locked' || secState === 'secured';
    }

    const anyDoorOpen =
      isDoorOpen(doors.leftFront) ||
      isDoorOpen(doors.leftRear) ||
      isDoorOpen(doors.rightFront) ||
      isDoorOpen(doors.rightRear);
    snapshot.doorOpen = anyDoorOpen;

    snapshot.trunkOpen = isDoorOpen(doors.trunk);
    snapshot.hoodOpen = isDoorOpen(doors.hood);
  }

  // Windows
  const windows = state.windowsState;
  if (windows) {
    const anyWindowOpen =
      isWindowOpen(windows.leftFront) ||
      isWindowOpen(windows.leftRear) ||
      isWindowOpen(windows.rightFront) ||
      isWindowOpen(windows.rightRear) ||
      isWindowOpen(windows.rear);
    snapshot.windowOpen = anyWindowOpen;
  }

  // Location
  if (state.location?.coordinates?.latitude != null && state.location?.coordinates?.longitude != null) {
    snapshot.location = {
      latitude: state.location.coordinates.latitude,
      longitude: state.location.coordinates.longitude,
      heading: state.location.heading ?? null,
      timestamp: state.lastUpdatedAt ?? null,
    };
  }

  // Climate
  if (state.climateControlState?.activity) {
    snapshot.climateActive = state.climateControlState.activity.toLowerCase() !== 'standby'
      && state.climateControlState.activity.toLowerCase() !== 'inactive';
  }

  // Timestamps
  snapshot.lastUpdated = state.lastUpdatedAt ?? state.lastFetched ?? new Date().toISOString();

  return snapshot;
}
