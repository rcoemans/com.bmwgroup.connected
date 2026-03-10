'use strict';

export type Region = 'row' | 'na' | 'cn';

export const BMW_REGIONS: Record<Region, { label: string; apiBase: string; authBase: string }> = {
  row: {
    label: 'Rest of World (Europe, etc.)',
    apiBase: 'https://cocoapi.bmwgroup.com',
    authBase: 'https://customer.bmwgroup.com',
  },
  na: {
    label: 'North America',
    apiBase: 'https://cocoapi.bmwgroup.us',
    authBase: 'https://login.bmwusa.com',
  },
  cn: {
    label: 'China',
    apiBase: 'https://myprofile.bmw.com.cn',
    authBase: 'https://customer.bmwgroup.cn',
  },
};

export const MYBMW_OAUTH_CONFIG = {
  clientId: '31c357a0-7a1d-4590-aa99-33b97244d048',
  redirectUri: 'com.bmw.connected://oauth',
  scope: 'openid profile email offline_access smacc vehicle_data googleapis',
  tokenEndpointPath: '/gcdm/oauth/token',
  authEndpointPath: '/gcdm/oauth/authenticate',
};

export const MYBMW_HEADERS = {
  'x-user-agent': 'android(v1.7.0);bmw;2.5.2',
  'Content-Type': 'application/x-www-form-urlencoded',
};

export const MYBMW_API_PATHS = {
  vehicles: '/eadrax-vcs/v5/vehicles',
  vehicleState: '/eadrax-vcs/v5/vehicles/{vin}/state',
  remoteCommand: '/eadrax-vrccs/v3/presentation/remote-commands/{vin}/{command}',
  commandStatus: '/eadrax-vrccs/v3/presentation/remote-commands/{vin}/state/{eventId}',
  chargingProfile: '/eadrax-crccs/v2/vehicles/{vin}',
};

export const CARDATA_CONFIG = {
  apiBase: 'https://api.bmwgroup.com',
  tokenEndpoint: 'https://api.bmwgroup.com/as/token.oauth2',
  authEndpoint: 'https://api.bmwgroup.com/as/authorization.oauth2',
  scope: 'vehicle_data',
  apiPaths: {
    vehicles: '/cardata/v1/vehicles',
    telemetry: '/cardata/v1/vehicles/{vin}/telemetry',
    position: '/cardata/v1/vehicles/{vin}/position',
    trips: '/cardata/v1/vehicles/{vin}/trips',
  },
};

export const POLLING_PRESETS: Record<string, number> = {
  low: 15 * 60 * 1000,
  balanced: 10 * 60 * 1000,
  responsive: 5 * 60 * 1000,
};

export const COMMAND_FOLLOW_UP_DELAYS = [15_000, 30_000, 60_000];

export const REMOTE_COMMANDS = {
  lock: 'door-lock',
  unlock: 'door-unlock',
  flashLights: 'light-flash',
  honkHorn: 'horn-blow',
  startClimate: 'climate-now',
  stopClimate: 'climate-stop',
  sendDestination: 'send-poi',
} as const;
