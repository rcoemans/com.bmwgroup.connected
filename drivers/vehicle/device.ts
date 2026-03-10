'use strict';

import Homey from 'homey';
import { VehicleService } from '../../lib/services/vehicle-service';
import { Logger } from '../../lib/utils/logger';
import {
  VehicleSnapshot,
  ProviderMode,
  ProviderName,
  VehicleDeviceData,
} from '../../lib/models/vehicle';

const POLLING_INTERVALS: Record<string, number> = {
  low: 15 * 60 * 1000,
  balanced: 10 * 60 * 1000,
  responsive: 5 * 60 * 1000,
};

class VehicleDevice extends Homey.Device {

  private vehicleService!: VehicleService;
  private logger!: Logger;
  private pollInterval: NodeJS.Timeout | null = null;
  private usingFallback: boolean = false;
  private tripBaselineOdometer: number | null = null;

  async onInit() {
    this.logger = new Logger(this, `Vehicle:${this.getName()}`);
    this.vehicleService = (this.homey.app as any).getVehicleService();

    this.logger.setDebugEnabled(this.getSetting('enable_debug_logging') ?? false);
    this.logger.info('Vehicle device initialized');

    // Register capability listener for settable locked capability
    if (this.hasCapability('locked')) {
      this.registerCapabilityListener('locked', async (value: boolean) => {
        if (value) {
          await this.executeCommand('lock');
        } else {
          this.logger.warn('Unlock via Homey is not supported for safety reasons');
          throw new Error(this.homey.__('errors.unlock_not_supported'));
        }
      });
    }

    // Start polling
    await this.startPolling();

    // Initial data refresh
    await this.refreshVehicleData();
  }

  async onSettings(event: { oldSettings: Record<string, unknown>; newSettings: Record<string, unknown>; changedKeys: string[] }): Promise<string | void> {
    if (event.changedKeys.includes('polling_preset')) {
      await this.startPolling();
    }
    if (event.changedKeys.includes('enable_debug_logging')) {
      this.logger.setDebugEnabled(event.newSettings.enable_debug_logging as boolean);
    }
  }

  async onDeleted() {
    this.stopPolling();
    this.logger.info('Vehicle device deleted');
  }

  // --- Public methods used by flow cards ---

  async refreshVehicleData(): Promise<void> {
    const deviceData = this.getData() as VehicleDeviceData;
    const providerMode = (this.getSetting('provider_mode') ?? deviceData.providerMode ?? 'hybrid') as ProviderMode;
    const preferredRead = (this.getSetting('preferred_read_provider') ?? deviceData.preferredReadProvider ?? 'cardata') as ProviderName;

    try {
      const snapshot = await this.vehicleService.getSnapshot(
        deviceData.vin,
        providerMode,
        preferredRead,
        true, // force refresh
      );

      await this.applySnapshot(snapshot);

      // Fire data updated trigger
      const dataUpdatedTrigger = this.homey.flow.getDeviceTriggerCard('vehicle-data-updated');
      await dataUpdatedTrigger.trigger(this, {
        provider: snapshot.source ? Object.values(snapshot.source)[0] ?? 'unknown' : 'unknown',
        age: this.getCapabilityValue('vehicle_data_age') ?? 0,
        vin: deviceData.vin,
      }).catch((err: Error) => this.logger.debug('Trigger error:', err.message));

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Failed to refresh vehicle data:', message);
    }
  }

  async executeCommand(command: string, params?: Record<string, unknown>): Promise<void> {
    const deviceData = this.getData() as VehicleDeviceData;
    const enableRemote = this.getSetting('enable_remote_commands') ?? false;

    if (!enableRemote) {
      throw new Error(this.homey.__('errors.remote_commands_disabled'));
    }

    const result = await this.vehicleService.executeCommand(deviceData.vin, command, params);

    if (result.status === 'failed') {
      const failedTrigger = this.homey.flow.getDeviceTriggerCard('vehicle-remote-command-failed');
      await failedTrigger.trigger(this, {
        command,
        provider: result.provider,
        reason: result.error ?? 'Unknown error',
      }).catch((err: Error) => this.logger.debug('Trigger error:', err.message));

      throw new Error(result.error ?? this.homey.__('errors.command_failed'));
    }

    const succeededTrigger = this.homey.flow.getDeviceTriggerCard('vehicle-remote-command-succeeded');
    await succeededTrigger.trigger(this, {
      command,
      provider: result.provider,
    }).catch((err: Error) => this.logger.debug('Trigger error:', err.message));
  }

  async setProviderMode(mode: string): Promise<void> {
    await this.setSettings({ provider_mode: mode });
    this.logger.info(`Provider mode changed to: ${mode}`);
    await this.refreshVehicleData();
  }

  async resetTripDistance(): Promise<void> {
    const odometer = this.getCapabilityValue('vehicle_odometer');
    if (odometer != null) {
      this.tripBaselineOdometer = odometer;
      await this.setStoreValue('tripBaselineOdometer', odometer);
      this.logger.info(`Trip distance baseline reset to ${odometer} km`);
    }
  }

  isUsingFallbackProvider(): boolean {
    return this.usingFallback;
  }

  // --- Private methods ---

  private async applySnapshot(snapshot: Partial<VehicleSnapshot>): Promise<void> {
    const safeSet = async (capability: string, value: unknown) => {
      if (value != null && this.hasCapability(capability)) {
        const current = this.getCapabilityValue(capability);
        if (current !== value) {
          await this.setCapabilityValue(capability, value).catch((err: Error) =>
            this.logger.warn(`Failed to set ${capability}:`, err.message)
          );
        }
      }
    };

    // System capabilities
    await safeSet('locked', snapshot.doorsLocked);
    await safeSet('alarm_contact', snapshot.doorOpen ?? false);
    await safeSet('measure_battery', snapshot.batteryPercent);
    await safeSet('measure_temperature', null); // Set when available from API

    // Custom capabilities
    await safeSet('measure_fuel', snapshot.fuelPercent);
    await safeSet('vehicle_odometer', snapshot.odometerKm);
    await safeSet('vehicle_range', snapshot.remainingRangeKm);
    await safeSet('vehicle_fuel_range', snapshot.remainingFuelRangeKm);
    await safeSet('vehicle_electric_range', snapshot.remainingElectricRangeKm);
    await safeSet('vehicle_climate_active', snapshot.climateActive);
    await safeSet('vehicle_window_open', snapshot.windowOpen);
    await safeSet('vehicle_trunk_open', snapshot.trunkOpen);
    await safeSet('vehicle_hood_open', snapshot.hoodOpen);
    await safeSet('vehicle_brand', snapshot.brand);

    // Provider info
    if (snapshot.source) {
      const providers = [...new Set(Object.values(snapshot.source))];
      await safeSet('vehicle_provider', providers.join(', '));
    }

    // Data age and availability
    if (snapshot.lastUpdated) {
      await safeSet('vehicle_last_update', snapshot.lastUpdated);
      const ageMs = Date.now() - new Date(snapshot.lastUpdated).getTime();
      const ageMin = Math.round(ageMs / 60_000);
      await safeSet('vehicle_data_age', ageMin);

      const staleThreshold = this.getSetting('data_stale_threshold') ?? 60;
      const wasAvailable = this.getCapabilityValue('vehicle_available');
      const isAvailable = ageMin <= staleThreshold;
      await safeSet('vehicle_available', isAvailable);

      // Fire availability triggers
      if (wasAvailable === false && isAvailable) {
        const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-became-available');
        await trigger.trigger(this, { provider: 'auto' }).catch(() => {});
      } else if (wasAvailable === true && !isAvailable) {
        const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-became-unavailable');
        await trigger.trigger(this, { reason: 'Data stale' }).catch(() => {});
      }
    }

    // Range threshold check
    const range = snapshot.remainingRangeKm;
    const rangeThreshold = this.getSetting('low_range_threshold') ?? 50;
    if (range != null && range <= rangeThreshold) {
      const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-range-below-threshold');
      await trigger.trigger(this, { rangeKm: range, threshold: rangeThreshold }).catch(() => {});
    }

    // Climate triggers
    const prevClimate = this.getCapabilityValue('vehicle_climate_active');
    if (prevClimate === false && snapshot.climateActive === true) {
      const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-climate-started');
      await trigger.trigger(this, { provider: 'auto' }).catch(() => {});
    } else if (prevClimate === true && snapshot.climateActive === false) {
      const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-climate-stopped');
      await trigger.trigger(this, { provider: 'auto' }).catch(() => {});
    }

    // Location change trigger
    if (snapshot.location) {
      const trigger = this.homey.flow.getDeviceTriggerCard('vehicle-location-changed');
      await trigger.trigger(this, {
        latitude: snapshot.location.latitude,
        longitude: snapshot.location.longitude,
      }).catch(() => {});
    }
  }

  private async startPolling(): Promise<void> {
    this.stopPolling();
    const preset = this.getSetting('polling_preset') ?? 'balanced';
    const intervalMs = POLLING_INTERVALS[preset] ?? POLLING_INTERVALS.balanced;

    this.pollInterval = this.homey.setInterval(async () => {
      await this.refreshVehicleData();
    }, intervalMs);

    this.logger.info(`Polling started: ${preset} (${intervalMs / 1000}s)`);
  }

  private stopPolling(): void {
    if (this.pollInterval) {
      this.homey.clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

}

module.exports = VehicleDevice;
