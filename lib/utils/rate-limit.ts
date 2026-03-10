'use strict';

export class RateLimiter {
  private consecutiveFailures: number = 0;
  private baseIntervalMs: number;
  private maxBackoffMultiplier: number;
  private lastAttempt: number = 0;

  constructor(baseIntervalMs: number = 60_000, maxBackoffMultiplier: number = 8) {
    this.baseIntervalMs = baseIntervalMs;
    this.maxBackoffMultiplier = maxBackoffMultiplier;
  }

  canProceed(): boolean {
    const now = Date.now();
    const requiredWait = this.getCurrentIntervalMs();
    return (now - this.lastAttempt) >= requiredWait;
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.lastAttempt = Date.now();
  }

  recordFailure(): void {
    this.consecutiveFailures++;
    this.lastAttempt = Date.now();
  }

  getCurrentIntervalMs(): number {
    if (this.consecutiveFailures <= 1) return this.baseIntervalMs;
    const multiplier = Math.min(
      Math.pow(2, this.consecutiveFailures - 1),
      this.maxBackoffMultiplier
    );
    return this.baseIntervalMs * multiplier;
  }

  getConsecutiveFailures(): number {
    return this.consecutiveFailures;
  }

  reset(): void {
    this.consecutiveFailures = 0;
    this.lastAttempt = 0;
  }
}
