'use strict';

// --- MyBMW / ConnectedDrive API response types ---

export interface MyBmwVehicle {
  vin: string;
  model: string;
  bodyType?: string;
  brand?: string;
  year?: number;
  color?: string;
  driveTrain?: string;
  appVehicleType?: string;
  attributes?: {
    model?: string;
    year?: number;
    color?: string;
    brand?: string;
    bodyType?: string;
    driveTrain?: string;
    headUnitType?: string;
    hmiVersion?: string;
    softwareVersionCurrent?: {
      puStep?: { value?: string };
      iStep?: { value?: string };
    };
  };
  capabilities?: {
    climateNow?: { isEnabled?: boolean };
    lock?: { isEnabled?: boolean };
    horn?: { isEnabled?: boolean };
    lights?: { isEnabled?: boolean };
    sendPoi?: { isEnabled?: boolean };
    unlock?: { isEnabled?: boolean };
    remoteServicesActivated?: { isEnabled?: boolean };
  };
}

export interface MyBmwVehicleState {
  currentMileage?: { mileage?: number; units?: string };
  combustionFuelLevel?: {
    remainingFuelPercent?: number;
    remainingFuelLiters?: number;
    range?: number;
  };
  electricChargingState?: {
    chargingLevelPercent?: number;
    range?: number;
    isChargerConnected?: boolean;
    chargingStatus?: string;
  };
  doorsState?: {
    combinedSecurityState?: string;
    leftFront?: string;
    leftRear?: string;
    rightFront?: string;
    rightRear?: string;
    trunk?: string;
    hood?: string;
    combinedState?: string;
  };
  windowsState?: {
    leftFront?: string;
    leftRear?: string;
    rightFront?: string;
    rightRear?: string;
    rear?: string;
    combinedState?: string;
  };
  roofState?: {
    roofState?: string;
    roofStateType?: string;
  };
  location?: {
    coordinates?: {
      latitude?: number;
      longitude?: number;
    };
    address?: {
      formatted?: string;
    };
    heading?: number;
  };
  lastFetched?: string;
  lastUpdatedAt?: string;
  isVehicleActive?: boolean;
  climateControlState?: {
    activity?: string;
  };
  checkControlMessages?: Array<{
    type?: string;
    severity?: string;
    description?: string;
  }>;
  requiredServices?: Array<{
    type?: string;
    status?: string;
    dateTime?: string;
    mileage?: number;
  }>;
}

export interface MyBmwCommandResponse {
  eventId?: string;
  creationTime?: string;
  eventStatus?: string;
  errorDetails?: {
    title?: string;
    description?: string;
  };
}

export interface MyBmwCommandStatusResponse {
  eventId?: string;
  eventStatus?: string;
  errorDetails?: {
    title?: string;
    description?: string;
  };
}

// --- CarData API response types ---

export interface CarDataVehicle {
  vin: string;
  brand?: string;
  model?: string;
  year?: number;
  bodyType?: string;
  driveTrain?: string;
}

export interface CarDataTelemetry {
  vin: string;
  timestamp?: string;
  mileage?: {
    value?: number;
    unit?: string;
  };
  fuelLevel?: {
    value?: number;
    unit?: string;
  };
  batteryLevel?: {
    value?: number;
    unit?: string;
  };
  remainingRange?: {
    value?: number;
    unit?: string;
    fuel?: number;
    electric?: number;
  };
}

export interface CarDataPosition {
  vin: string;
  timestamp?: string;
  latitude?: number;
  longitude?: number;
  heading?: number;
}
