'use strict';

import Homey from 'homey';

export class Logger {
  private context: string;
  private homey: Homey.App | Homey.Device | Homey.Driver;
  private debugEnabled: boolean;

  constructor(homey: Homey.App | Homey.Device | Homey.Driver, context: string, debugEnabled = false) {
    this.homey = homey;
    this.context = context;
    this.debugEnabled = debugEnabled;
  }

  setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
  }

  info(message: string, ...args: unknown[]): void {
    this.homey.log(`[${this.context}] ${message}`, ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    this.homey.log(`[${this.context}] WARN: ${message}`, ...args);
  }

  error(message: string, ...args: unknown[]): void {
    this.homey.error(`[${this.context}] ERROR: ${message}`, ...args);
  }

  debug(message: string, ...args: unknown[]): void {
    if (this.debugEnabled) {
      this.homey.log(`[${this.context}] DEBUG: ${message}`, ...args);
    }
  }
}
