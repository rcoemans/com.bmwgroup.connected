'use strict';

import { CarDataVehicle, CarDataTelemetry, CarDataPosition } from '../models/api-types';
import { VehicleSnapshot, Brand, DriveTrain } from '../models/vehicle';
import { VehicleListItem } from '../providers/base-provider';

function parseBrand(raw?: string): Brand {
  if (!raw) return 'bmw';
  return raw.toLowerCase().includes('mini') ? 'mini' : 'bmw';
}

function parseDriveTrain(raw?: string): DriveTrain {
  if (!raw) return 'unknown';
  const lower = raw.toLowerCase();
  if (lower.includes('bev') || lower === 'electric') return 'bev';
  if (lower.includes('phev') || lower.includes('plugin')) return 'phev';
  if (lower.includes('combustion') || lower.includes('ice')) return 'ice';
  return 'unknown';
}

export function normalizeVehicleList(vehicles: CarDataVehicle[]): VehicleListItem[] {
  return vehicles.map((v) => ({
    vin: v.vin,
    brand: v.brand ?? 'BMW',
    model: v.model ?? 'Unknown',
    name: `${v.brand ?? 'BMW'} ${v.model ?? v.vin}`,
    driveTrain: v.driveTrain ?? 'unknown',
  }));
}

export function normalizeTelemetry(
  vin: string,
  vehicle: CarDataVehicle,
  telemetry: CarDataTelemetry,
  position: CarDataPosition | null,
): Partial<VehicleSnapshot> {
  const snapshot: Partial<VehicleSnapshot> = {
    vin,
    brand: parseBrand(vehicle.brand),
    name: `${vehicle.brand ?? 'BMW'} ${vehicle.model ?? ''}`.trim(),
    model: vehicle.model ?? '',
    bodyType: vehicle.bodyType ?? null,
    driveTrain: parseDriveTrain(vehicle.driveTrain),
  };

  // Mileage
  if (telemetry.mileage?.value != null) {
    snapshot.odometerKm = telemetry.mileage.value;
  }

  // Fuel
  if (telemetry.fuelLevel?.value != null) {
    snapshot.fuelPercent = telemetry.fuelLevel.value;
  }

  // Battery
  if (telemetry.batteryLevel?.value != null) {
    snapshot.batteryPercent = telemetry.batteryLevel.value;
  }

  // Range
  if (telemetry.remainingRange?.value != null) {
    snapshot.remainingRangeKm = telemetry.remainingRange.value;
  }
  if (telemetry.remainingRange?.fuel != null) {
    snapshot.remainingFuelRangeKm = telemetry.remainingRange.fuel;
  }
  if (telemetry.remainingRange?.electric != null) {
    snapshot.remainingElectricRangeKm = telemetry.remainingRange.electric;
  }

  // Position
  if (position?.latitude != null && position?.longitude != null) {
    snapshot.location = {
      latitude: position.latitude,
      longitude: position.longitude,
      heading: position.heading ?? null,
      timestamp: position.timestamp ?? null,
    };
  }

  // Timestamps
  snapshot.lastUpdated = telemetry.timestamp ?? new Date().toISOString();

  return snapshot;
}
