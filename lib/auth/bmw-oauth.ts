'use strict';

import { httpRequest, parseJsonSafe } from '../utils/http';
import { generateCodeVerifier, generateCodeChallenge, generateState, generateNonce } from '../utils/crypto';
import { TokenStore, TokenSet } from './token-store';
import { Logger } from '../utils/logger';
import { Region, BMW_REGIONS, MYBMW_OAUTH_CONFIG, MYBMW_HEADERS } from '../constants';

interface OAuthTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

export class BmwOAuth {
  private tokenStore: TokenStore;
  private logger: Logger;
  private region: Region;
  private codeVerifier: string | null = null;

  constructor(tokenStore: TokenStore, logger: Logger, region: Region = 'row') {
    this.tokenStore = tokenStore;
    this.logger = logger;
    this.region = region;
  }

  setRegion(region: Region): void {
    this.region = region;
  }

  private get authBase(): string {
    return BMW_REGIONS[this.region].authBase;
  }

  private get apiBase(): string {
    return BMW_REGIONS[this.region].apiBase;
  }

  async authenticate(username: string, password: string): Promise<boolean> {
    try {
      this.logger.info(`Authenticating with BMW (region: ${this.region})...`);

      // Step 1: Generate PKCE values
      this.codeVerifier = generateCodeVerifier();
      const codeChallenge = generateCodeChallenge(this.codeVerifier);
      const state = generateState();
      const nonce = generateNonce();

      // Step 2: Initial auth request to get authorization code
      const authParams = new URLSearchParams({
        client_id: MYBMW_OAUTH_CONFIG.clientId,
        response_type: 'code',
        scope: MYBMW_OAUTH_CONFIG.scope,
        redirect_uri: MYBMW_OAUTH_CONFIG.redirectUri,
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        username,
        password,
        grant_type: 'authorization_code',
      });

      const authUrl = `${this.authBase}${MYBMW_OAUTH_CONFIG.authEndpointPath}`;
      const authResponse = await httpRequest(authUrl, {
        method: 'POST',
        headers: {
          ...MYBMW_HEADERS,
          'Accept': 'application/json',
        },
        body: authParams,
      });

      // Handle redirect-based auth flow
      let authCode: string | null = null;

      if (authResponse.statusCode === 302 || authResponse.statusCode === 301) {
        const location = authResponse.headers.location ?? '';
        const redirectUrl = new URL(location, authUrl);
        authCode = redirectUrl.searchParams.get('code');
      } else if (authResponse.statusCode === 200) {
        const data = parseJsonSafe<{ redirect_to?: string; authorization?: string }>(authResponse.body);
        if (data?.redirect_to) {
          const redirectUrl = new URL(data.redirect_to);
          authCode = redirectUrl.searchParams.get('code');
        } else if (data?.authorization) {
          authCode = data.authorization;
        }
      }

      if (!authCode) {
        this.logger.error(`Authentication failed: no authorization code received (status ${authResponse.statusCode})`);
        return false;
      }

      // Step 3: Exchange code for tokens
      return await this.exchangeCodeForTokens(authCode);

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Authentication error:', message);
      return false;
    }
  }

  private async exchangeCodeForTokens(code: string): Promise<boolean> {
    const tokenUrl = `${this.authBase}${MYBMW_OAUTH_CONFIG.tokenEndpointPath}`;
    const tokenParams = new URLSearchParams({
      code,
      code_verifier: this.codeVerifier ?? '',
      redirect_uri: MYBMW_OAUTH_CONFIG.redirectUri,
      grant_type: 'authorization_code',
    });

    const response = await httpRequest(tokenUrl, {
      method: 'POST',
      headers: {
        ...MYBMW_HEADERS,
        'Authorization': `Basic ${Buffer.from(`${MYBMW_OAUTH_CONFIG.clientId}:`).toString('base64')}`,
      },
      body: tokenParams,
    });

    if (response.statusCode !== 200) {
      this.logger.error(`Token exchange failed (status ${response.statusCode}): ${response.body}`);
      return false;
    }

    const data = parseJsonSafe<OAuthTokenResponse>(response.body);
    if (!data?.access_token) {
      this.logger.error('Token exchange failed: no access token in response');
      return false;
    }

    const tokens: TokenSet = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
      tokenType: data.token_type,
      scope: data.scope,
    };

    await this.tokenStore.saveTokens(tokens);
    this.logger.info('Successfully authenticated with BMW');
    return true;
  }

  async refreshAccessToken(): Promise<boolean> {
    const tokens = await this.tokenStore.getTokens();
    if (!tokens?.refreshToken) {
      this.logger.warn('No refresh token available');
      return false;
    }

    try {
      const tokenUrl = `${this.authBase}${MYBMW_OAUTH_CONFIG.tokenEndpointPath}`;
      const refreshParams = new URLSearchParams({
        refresh_token: tokens.refreshToken,
        grant_type: 'refresh_token',
        redirect_uri: MYBMW_OAUTH_CONFIG.redirectUri,
      });

      const response = await httpRequest(tokenUrl, {
        method: 'POST',
        headers: {
          ...MYBMW_HEADERS,
          'Authorization': `Basic ${Buffer.from(`${MYBMW_OAUTH_CONFIG.clientId}:`).toString('base64')}`,
        },
        body: refreshParams,
      });

      if (response.statusCode !== 200) {
        this.logger.error(`Token refresh failed (status ${response.statusCode})`);
        return false;
      }

      const data = parseJsonSafe<OAuthTokenResponse>(response.body);
      if (!data?.access_token) {
        this.logger.error('Token refresh failed: no access token');
        return false;
      }

      const newTokens: TokenSet = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || tokens.refreshToken,
        expiresAt: Date.now() + data.expires_in * 1000,
        tokenType: data.token_type,
        scope: data.scope,
      };

      await this.tokenStore.saveTokens(newTokens);
      this.logger.debug('Access token refreshed successfully');
      return true;

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Token refresh error:', message);
      return false;
    }
  }

  async getValidAccessToken(): Promise<string | null> {
    const isValid = await this.tokenStore.isTokenValid();
    if (!isValid) {
      const refreshed = await this.refreshAccessToken();
      if (!refreshed) return null;
    }
    const tokens = await this.tokenStore.getTokens();
    return tokens?.accessToken ?? null;
  }

  async logout(): Promise<void> {
    await this.tokenStore.clearTokens();
    this.logger.info('Logged out');
  }
}
