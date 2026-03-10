'use strict';

import { VehicleSnapshot, ProviderHealth, ProviderName, CommandResult } from '../models/vehicle';
import { Logger } from '../utils/logger';
import { RateLimiter } from '../utils/rate-limit';

export interface VehicleListItem {
  vin: string;
  brand: string;
  model: string;
  name: string;
  driveTrain: string;
}

export abstract class BaseProvider {
  protected logger: Logger;
  protected rateLimiter: RateLimiter;
  protected health: ProviderHealth;

  constructor(logger: Logger, baseIntervalMs: number = 60_000) {
    this.logger = logger;
    this.rateLimiter = new RateLimiter(baseIntervalMs);
    this.health = {
      authenticated: false,
      lastSuccess: null,
      lastError: null,
    };
  }

  abstract get name(): ProviderName;

  abstract authenticate(credentials: Record<string, string>): Promise<boolean>;

  abstract listVehicles(): Promise<VehicleListItem[]>;

  abstract getVehicleSnapshot(vin: string): Promise<Partial<VehicleSnapshot> | null>;

  getHealth(): ProviderHealth {
    return { ...this.health };
  }

  isAuthenticated(): boolean {
    return this.health.authenticated;
  }

  protected markSuccess(): void {
    this.health.lastSuccess = new Date().toISOString();
    this.health.lastError = null;
    this.rateLimiter.recordSuccess();
  }

  protected markFailure(error: string): void {
    this.health.lastError = error;
    this.rateLimiter.recordFailure();
  }
}
