'use strict';

import Homey from 'homey';
import { VehicleService } from '../../lib/services/vehicle-service';
import { VehicleDeviceData, Brand } from '../../lib/models/vehicle';
import { Region } from '../../lib/constants';

class VehicleDriver extends Homey.Driver {

  async onInit() {
    this.log('VehicleDriver initialized');
  }

  async onPair(session: Homey.Driver.PairSession) {
    let brand: Brand = 'bmw';
    let region: Region = 'row';
    let username = '';
    let password = '';

    session.setHandler('brand_select', async (data: { brand: Brand }) => {
      brand = data.brand;
      this.log(`Pairing: brand selected: ${brand}`);
    });

    session.setHandler('login', async (data: { username: string; password: string; region: string }) => {
      username = data.username;
      password = data.password;
      region = (data.region as Region) || 'row';

      this.log(`Pairing: attempting login (region: ${region})...`);

      const vehicleService = this.getVehicleService();
      const credentials = { username, password, region };
      const authenticated = await vehicleService.authenticate(credentials);

      if (!authenticated) {
        throw new Error(this.homey.__('errors.not_authenticated'));
      }

      return true;
    });

    session.setHandler('list_devices', async () => {
      this.log('Pairing: listing devices...');

      const vehicleService = this.getVehicleService();
      const vehicles = await vehicleService.listVehicles();

      if (vehicles.length === 0) {
        this.log('Pairing: no vehicles found');
        return [];
      }

      return vehicles.map((vehicle) => ({
        name: vehicle.name,
        data: {
          id: vehicle.vin,
        },
        store: {
          brand: vehicle.brand?.toLowerCase() === 'mini' ? 'mini' : 'bmw',
          vin: vehicle.vin,
          providerMode: 'hybrid',
          preferredReadProvider: 'cardata',
          preferredCommandProvider: 'connecteddrive',
          region,
          supportsRemoteLock: true,
          supportsRemoteFlash: true,
          supportsHorn: true,
          supportsClimate: false,
          supportsNavigationSend: true,
        } as VehicleDeviceData,
        icon: `/drivers/vehicle/assets/icon.svg`,
      }));
    });
  }

  private getVehicleService(): VehicleService {
    return (this.homey.app as any).getVehicleService();
  }

}

module.exports = VehicleDriver;
