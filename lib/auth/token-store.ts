'use strict';

import Homey from 'homey';

export interface TokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  scope?: string;
}

export class TokenStore {
  private homey: Homey.App;
  private prefix: string;

  constructor(homey: Homey.App, prefix: string) {
    this.homey = homey;
    this.prefix = prefix;
  }

  async getTokens(): Promise<TokenSet | null> {
    const raw = this.homey.homey.settings.get(`${this.prefix}_tokens`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as TokenSet;
    } catch {
      return null;
    }
  }

  async saveTokens(tokens: TokenSet): Promise<void> {
    this.homey.homey.settings.set(`${this.prefix}_tokens`, JSON.stringify(tokens));
  }

  async clearTokens(): Promise<void> {
    this.homey.homey.settings.unset(`${this.prefix}_tokens`);
  }

  async isTokenValid(): Promise<boolean> {
    const tokens = await this.getTokens();
    if (!tokens) return false;
    return Date.now() < tokens.expiresAt - 60_000; // 1 min buffer
  }

  async hasRefreshToken(): Promise<boolean> {
    const tokens = await this.getTokens();
    return !!(tokens?.refreshToken);
  }
}
