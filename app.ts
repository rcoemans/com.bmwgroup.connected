'use strict';

import Homey from 'homey';
import { VehicleService } from './lib/services/vehicle-service';

module.exports = class BMWMINIConnectedApp extends Homey.App {

  private vehicleService!: VehicleService;

  async onInit() {
    this.vehicleService = new VehicleService(this);
    this.registerFlowCards();

    // Attempt to restore previous auth sessions
    await this.vehicleService.restoreSession().catch((err: Error) => {
      this.log('Session restore skipped:', err.message);
    });

    this.log('BMW & MINI Connected has been initialized');
  }

  getVehicleService(): VehicleService {
    return this.vehicleService;
  }

  private registerFlowCards(): void {
    // --- Trigger cards ---
    this.homey.flow.getDeviceTriggerCard('vehicle-data-updated');
    this.homey.flow.getDeviceTriggerCard('vehicle-became-available');
    this.homey.flow.getDeviceTriggerCard('vehicle-became-unavailable');
    this.homey.flow.getDeviceTriggerCard('vehicle-provider-switched');
    this.homey.flow.getDeviceTriggerCard('vehicle-location-changed');
    this.homey.flow.getDeviceTriggerCard('vehicle-range-below-threshold');
    this.homey.flow.getDeviceTriggerCard('vehicle-climate-started');
    this.homey.flow.getDeviceTriggerCard('vehicle-climate-stopped');
    this.homey.flow.getDeviceTriggerCard('vehicle-remote-command-succeeded');
    this.homey.flow.getDeviceTriggerCard('vehicle-remote-command-failed');

    // --- Condition cards ---
    this.homey.flow.getConditionCard('vehicle-is-locked')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('locked') === true;
      });

    this.homey.flow.getConditionCard('vehicle-is-available')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('vehicle_available') === true;
      });

    this.homey.flow.getConditionCard('vehicle-data-is-fresh')
      .registerRunListener(async (args) => {
        const dataAge = args.device.getCapabilityValue('vehicle_data_age') ?? Infinity;
        return dataAge <= args.maxAgeMin;
      });

    this.homey.flow.getConditionCard('vehicle-is-using-fallback')
      .registerRunListener(async (args) => {
        return args.device.isUsingFallbackProvider();
      });

    this.homey.flow.getConditionCard('any-door-is-open')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('alarm_contact') === true;
      });

    this.homey.flow.getConditionCard('trunk-is-open')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('vehicle_trunk_open') === true;
      });

    this.homey.flow.getConditionCard('windows-are-open')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('vehicle_window_open') === true;
      });

    this.homey.flow.getConditionCard('fuel-level-comparison')
      .registerRunListener(async (args) => {
        const fuelLevel = args.device.getCapabilityValue('measure_fuel') ?? 0;
        return this.compareValues(fuelLevel, args.operator, args.value);
      });

    this.homey.flow.getConditionCard('battery-level-comparison')
      .registerRunListener(async (args) => {
        const batteryLevel = args.device.getCapabilityValue('measure_battery') ?? 0;
        return this.compareValues(batteryLevel, args.operator, args.value);
      });

    this.homey.flow.getConditionCard('range-comparison')
      .registerRunListener(async (args) => {
        const range = args.device.getCapabilityValue('vehicle_range') ?? 0;
        return this.compareValues(range, args.operator, args.value);
      });

    this.homey.flow.getConditionCard('climate-is-active')
      .registerRunListener(async (args) => {
        return args.device.getCapabilityValue('vehicle_climate_active') === true;
      });

    // --- Action cards ---
    this.homey.flow.getActionCard('refresh-vehicle-data')
      .registerRunListener(async (args) => {
        await args.device.refreshVehicleData();
      });

    this.homey.flow.getActionCard('lock-vehicle')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('lock');
      });

    this.homey.flow.getActionCard('flash-lights')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('flashLights');
      });

    this.homey.flow.getActionCard('honk-horn')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('honkHorn');
      });

    this.homey.flow.getActionCard('start-climate')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('startClimate');
      });

    this.homey.flow.getActionCard('stop-climate')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('stopClimate');
      });

    this.homey.flow.getActionCard('send-destination')
      .registerRunListener(async (args) => {
        await args.device.executeCommand('sendDestination', {
          label: args.label,
          latitude: args.latitude,
          longitude: args.longitude,
        });
      });

    this.homey.flow.getActionCard('switch-provider-mode')
      .registerRunListener(async (args) => {
        await args.device.setProviderMode(args.mode);
      });

    this.homey.flow.getActionCard('reset-trip-distance')
      .registerRunListener(async (args) => {
        await args.device.resetTripDistance();
      });
  }

  private compareValues(actual: number, operator: string, target: number): boolean {
    switch (operator) {
      case 'gt': return actual > target;
      case 'lt': return actual < target;
      case 'gte': return actual >= target;
      case 'lte': return actual <= target;
      default: return false;
    }
  }

}
