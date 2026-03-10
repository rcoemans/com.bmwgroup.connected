
# BMW & MINI Connected — Homey App Design Document

Version: 1.1  
Audience: Homey app developer / maintainer  
Scope: Single-driver Homey app for BMW and MINI vehicles, supporting BMW CarData and ConnectedDrive in selectable or hybrid mode.

---

## 1. Product Direction

### Recommended app name
**BMW & MINI Connected**

### Recommended app id
`com.bmwgroup.connected`

Why:
- neutral across BMW and MINI
- stable even if BMW changes backend details later
- avoids binding the app id to one provider (`cardata` or `connecteddrive`)

### Recommended short description
Connect your BMW or MINI to Homey using BMW CarData and ConnectedDrive, with optional hybrid fallback between official telemetry and richer vehicle services.

### Recommended App Store description
Connect your BMW or MINI to Homey.

This app supports BMW Group vehicles using:
- the official **BMW CarData API** for stable read-only telemetry
- the **ConnectedDrive backend** for richer vehicle status and remote services where available

Features may include:
- vehicle location
- fuel level or battery level
- remaining range
- mileage / odometer
- door and lock state
- maintenance data
- flash lights / horn
- remote ventilation or climate
- send destination to navigation

The app can run in **CarData**, **ConnectedDrive**, or **Hybrid** mode.

### Recommended brand color
`#2B2B2B`

Why:
- neutral between BMW and MINI
- works well with an automotive aesthetic
- avoids over-committing to BMW blue or MINI red

### Icon direction
Use a neutral “connected car” visual rather than official BMW or MINI logos.

Suggested motifs:
- car silhouette + signal waves
- car + map pin
- car + cloud / sync glyph

Avoid official roundel or winged logos unless licensing is explicitly cleared.

---

## 2. Recommended Homey Architecture

### Driver strategy
Use **one driver**:

- `vehicle` → **BMW Group Vehicle**

Reason:
- BMW and MINI logic is mostly shared
- pairing can capture brand and provider mode
- capabilities vary more by vehicle/equipment than by badge
- one driver simplifies maintenance and upgrades

### Core modules
```text
/app.js
/app.json
/drivers/vehicle/driver.js
/drivers/vehicle/device.js
/drivers/vehicle/pair/
/lib/providers/cardata-provider.js
/lib/providers/connecteddrive-provider.js
/lib/router/capability-router.js
/lib/auth/cardata-oauth.js
/lib/auth/connecteddrive-auth.js
/lib/normalizers/cardata-normalizer.js
/lib/normalizers/connecteddrive-normalizer.js
/lib/models/vehicle.js
/lib/utils/cache.js
/lib/utils/rate-limit.js
/lib/utils/logger.js
```

### Internal layers
```text
Homey Device
   ↓
Vehicle Service
   ↓
Capability Router
   ├─ CarData Provider
   └─ ConnectedDrive Provider
   ↓
Normalizer / Mapper
   ↓
Unified Vehicle Model
```

### Provider modes
- **CarData only**
- **ConnectedDrive only**
- **Hybrid (recommended)**
- **Hybrid with manual provider priority override**

---

## 3. Pairing Flow Recommendation

### Pairing steps
1. Select brand
   - BMW
   - MINI

2. Select provider mode
   - CarData
   - ConnectedDrive
   - Hybrid

3. Authenticate required providers
   - CarData OAuth if CarData or Hybrid selected
   - ConnectedDrive login/auth if ConnectedDrive or Hybrid selected

4. Discover vehicles

5. Select vehicle

6. Capability detection and preview

7. Add device

### Device data stored at pairing
```json
{
  "brand": "bmw",
  "vin": "WBA.............",
  "providerMode": "hybrid",
  "preferredReadProvider": "cardata",
  "preferredCommandProvider": "connecteddrive",
  "region": "eu",
  "supportsRemoteLock": true,
  "supportsRemoteFlash": true,
  "supportsHorn": true,
  "supportsClimate": false,
  "supportsNavigationSend": true
}
```

---

## 4. Unified Vehicle Model

Create a normalized vehicle object regardless of source.

```json
{
  "vin": "string",
  "brand": "bmw|mini",
  "name": "string",
  "model": "string",
  "bodyType": "string|null",
  "driveTrain": "ice|phev|bev|unknown",
  "odometerKm": 0,
  "fuelPercent": 0,
  "batteryPercent": null,
  "remainingRangeKm": 0,
  "remainingElectricRangeKm": null,
  "remainingFuelRangeKm": null,
  "location": {
    "latitude": 0,
    "longitude": 0,
    "heading": null,
    "timestamp": null
  },
  "doorsLocked": true,
  "doorOpen": false,
  "windowOpen": false,
  "hoodOpen": false,
  "trunkOpen": false,
  "charging": false,
  "climateActive": false,
  "engineRunning": null,
  "lastUpdated": "2026-03-10T10:00:00Z",
  "source": {
    "odometerKm": "cardata",
    "fuelPercent": "cardata",
    "doorsLocked": "connecteddrive"
  }
}
```

This source map is useful for diagnostics and support.

---

## 5. Recommended Homey Capabilities

Use system capabilities where possible. Add custom capabilities only when there is no good built-in equivalent.

### Core system capabilities
| Capability | Type | Use |
|---|---|---|
| `measure_fuel` | number | fuel level in % |
| `measure_battery` | number | EV/PHEV battery level in % |
| `meter_distance` | number | odometer / mileage |
| `measure_temperature` | number | cabin or outside temperature if available |
| `alarm_contact` | boolean | any door / access point open |
| `locked` | boolean | vehicle lock state |
| `alarm_tamper` | boolean | alarm / intrusion indication if available |

### Recommended custom capabilities
| Capability id | Type | Use |
|---|---|---|
| `vehicle_range_km` | number | total remaining range |
| `vehicle_fuel_range_km` | number | fuel-only range |
| `vehicle_electric_range_km` | number | electric-only range |
| `vehicle_last_update` | string / number | last vehicle data timestamp |
| `vehicle_provider` | enum/string | source currently used |
| `vehicle_brand` | enum/string | BMW or MINI |
| `vehicle_trip_distance_km` | number | calculated trip distance |
| `vehicle_climate_active` | boolean | remote ventilation/climate state |
| `vehicle_engine_running` | boolean | only if confidently supported |
| `vehicle_window_open` | boolean | any window open |
| `vehicle_trunk_open` | boolean | trunk/tailgate state |
| `vehicle_hood_open` | boolean | bonnet/hood state |
| `vehicle_available` | boolean | app sees recent data from at least one provider |
| `vehicle_data_age_min` | number | minutes since freshest update |

### Capability notes
- Prefer **one “contact/open” summary** (`alarm_contact`) plus optional detailed custom booleans.
- Do not expose shaky states unless you can explain their accuracy.
- Keep writeable capabilities limited to things that are safe and predictable.

---

## 6. Suggested Device Status Indicators

These should be visible quickly in the device tile or detail view.

### Primary indicators
| Indicator | Show when | Why it matters |
|---|---|---|
| Lock state | always | one of the most-used vehicle checks |
| Fuel/Battery % | always | essential telemetry |
| Remaining range | always | strong user value |
| Last update age | always | helps explain stale data |
| Open access point warning | when open | useful for security workflows |
| Climate active | when active | useful for departure automations |

### Badge ideas
- 🔒 locked
- 🔓 unlocked
- ⛽ low fuel
- 🔋 low battery
- 🚪 open
- ❄️ climate on
- 📍 location available
- ⚠️ data stale
- ☁️ provider degraded / fallback active

### Device availability state
Recommended rules:
- **available**: fresh data from at least one provider within configured window
- **degraded**: only fallback provider working or data older than normal
- **unavailable**: no successful data refresh within failure threshold

Suggested thresholds:
- fresh: ≤ 15 minutes
- degraded: > 15 and ≤ 60 minutes
- unavailable: > 60 minutes or all auth failed

---

## 7. Calculated Capabilities That Add Real Value

### 7.1 Data age
```text
vehicle_data_age_min = now - freshest(lastUpdated from any provider)
```

Useful for troubleshooting and automation gating.

### 7.2 Vehicle availability
```text
vehicle_available = vehicle_data_age_min <= configuredFreshnessThreshold
```

### 7.3 Low range
```text
low_range = vehicle_range_km <= userConfiguredLowRangeKm
```

Useful trigger.

### 7.4 Low fuel
```text
low_fuel = measure_fuel <= userConfiguredLowFuelPercent
```

### 7.5 Estimated trip distance
```text
trip_distance_km = current_odometer_km - trip_start_odometer_km
```

Trip start can be reset manually or automatically when leaving home geofence.

### 7.6 Home / away state
Based on last known GPS vs configured home geofence.

### 7.7 Staleness flag
```text
data_stale = vehicle_data_age_min > warningThresholdMin
```

### 7.8 Combined energy score (optional)
For PHEV:
```text
energy_ok = batteryPercent > X OR fuelPercent > Y
```

This can be a convenience condition card.

---

## 8. Flow Cards

Design cards around what users actually automate.

## 8.1 Trigger cards
| Trigger card | Tokens |
|---|---|
| Vehicle data updated | provider, age, VIN |
| Vehicle became available | provider |
| Vehicle became unavailable | reason |
| Vehicle switched to fallback provider | fromProvider, toProvider |
| Vehicle location changed | latitude, longitude |
| Vehicle arrived at location | locationName |
| Vehicle left location | locationName |
| Vehicle locked | provider |
| Vehicle unlocked | provider |
| Door / access point opened | which |
| Door / access point closed | which |
| Fuel level changed | oldValue, newValue |
| Battery level changed | oldValue, newValue |
| Remaining range dropped below threshold | rangeKm, threshold |
| Maintenance data changed | item, dueDate / dueDistance |
| Climate started | provider |
| Climate stopped | provider |
| Remote command succeeded | command, provider |
| Remote command failed | command, provider, reason |

## 8.2 Condition cards
| Condition card | Parameters |
|---|---|
| Vehicle is locked | none |
| Vehicle is unlocked | none |
| Vehicle is available | none |
| Vehicle data is fresh | maxAgeMin |
| Vehicle is using fallback provider | none |
| Vehicle is at location | location / radius |
| Vehicle is away from home | none |
| Any door is open | none |
| Trunk is open | none |
| Windows are open | none |
| Fuel level is above/below | percent |
| Battery level is above/below | percent |
| Remaining range is above/below | km |
| Climate is active | none |
| Vehicle supports command | command enum |

## 8.3 Action cards
| Action card | Parameters |
|---|---|
| Refresh vehicle data | provider / auto |
| Lock vehicle | none |
| Flash lights | none |
| Honk horn | none |
| Start climate / ventilation | mode / duration if supported |
| Stop climate / ventilation | none |
| Send destination to vehicle | label, latitude, longitude |
| Switch provider mode | CarData / ConnectedDrive / Hybrid |
| Force preferred read provider | CarData / ConnectedDrive |
| Reset trip distance baseline | none |
| Mark current position as named location | name |

### Action card safety notes
- Consider confirmation or advanced-setting enablement for horn.
- Consider region/vehicle capability checks before showing unsupported actions.
- Only register actions the paired vehicle can support.

---

## 9. Capability → API Mapping Table

This is one of the most important implementation tables.

| Unified field / Homey capability | CarData | ConnectedDrive | Notes |
|---|---|---|---|
| VIN / model metadata | yes | yes | use whichever is fresher or richer |
| `measure_fuel` | yes | yes | prefer CarData in Hybrid |
| `measure_battery` | yes | yes | relevant on BEV/PHEV only |
| `meter_distance` | yes | yes | prefer CarData |
| `vehicle_range_km` | yes | yes | prefer CarData, fallback ConnectedDrive |
| `vehicle_fuel_range_km` | possible | possible | depends on schema/model |
| `vehicle_electric_range_km` | possible | possible | BEV/PHEV only |
| lock state / `locked` | limited / model dependent | yes | prefer ConnectedDrive |
| open status / `alarm_contact` | limited / model dependent | yes | prefer ConnectedDrive |
| windows open | usually no / limited | model dependent | ConnectedDrive better chance |
| climate active | no / limited | yes | ConnectedDrive preferred |
| location | yes | yes | prefer fresher timestamp |
| maintenance / service | yes | yes | normalize carefully |
| command: lock | no | yes | ConnectedDrive only |
| command: flash lights | no | yes | ConnectedDrive only |
| command: horn | no | yes | ConnectedDrive only |
| command: send destination | no | yes | ConnectedDrive only |

### Hybrid policy recommendation
- Telemetry: **CarData first**
- Operational/security state: **ConnectedDrive first**
- Commands: **ConnectedDrive only**
- Freshness conflict: prefer **newer timestamp**
- Trust conflict with equal age: prefer provider designated for that field

---

## 10. Capability Detection Matrix — What Is Likely Supported by a 2018 BMW 320i

This is a practical expectation matrix, not a guarantee. Equipment, region, subscriptions, and backend policy matter.

### 2018 BMW 320i (F30, ConnectedDrive era)
| Feature | Likely support | Notes |
|---|---|---|
| vehicle metadata | yes | both providers |
| odometer | yes | both providers |
| fuel level | yes | both providers |
| remaining range | yes | both providers |
| location | yes | if ConnectedDrive active |
| lock state | yes | typically via ConnectedDrive |
| remote lock | usually yes | depends on enabled Remote Services |
| flash lights | usually yes | typical Remote Services feature |
| horn | often yes | depends on region/equipment |
| remote climate / ventilation | maybe | depends on vehicle equipment |
| send destination to navigation | often yes | if nav system present and service active |
| EV charge controls | no | ICE vehicle |

### MINI (general, same era)
| Feature | Likely support vs BMW | Notes |
|---|---|---|
| telemetry | similar | mostly shared backend concepts |
| lock state | similar | vehicle dependent |
| horn / flash | sometimes more variable | depends on equipment/region |
| navigation send | more variable | infotainment differences matter |
| climate | more variable | depends on option packages |

---

## 11. API Details — BMW CarData

### What it is
BMW CarData is the **official BMW Group customer-consented vehicle data interface**.

### Best role in this app
Use it as:
- the preferred source for **read-only telemetry**
- the stable fallback when ConnectedDrive becomes unreliable
- the “clean” source for odometer, range, fuel/battery, location, and maintenance data

### Strengths
- official documentation
- stable contract compared with reverse-engineered endpoints
- suited to long-term telemetry access
- more review-friendly for an app store submission narrative

### Weaknesses
- read-only
- may expose fewer operational or command-related states
- availability of some fields depends on vehicle and consent scope

### Typical resource categories
Practical groups to expect:
- vehicle list / metadata
- position / location
- fuel or battery status
- mileage / odometer
- maintenance / service
- status/event data (varies)

### Recommended wrapper interface
```js
class CarDataProvider {
  async authenticate() {}
  async listVehicles() {}
  async getVehicleSnapshot(vin) {}
  async getLocation(vin) {}
  async getEnergy(vin) {}
  async getOdometer(vin) {}
  async getMaintenance(vin) {}
}
```

### Normalization concerns
- timestamps may differ from ConnectedDrive
- naming can be ISO/telematics oriented rather than app-user oriented
- some values may be absent instead of false

---

## 12. API Details — ConnectedDrive

### What it is
ConnectedDrive in this context means the **unofficial / reverse-engineered backend used by BMW and MINI consumer apps and web flows**.

### Best role in this app
Use it for:
- richer live vehicle state
- lock/open/security state
- remote commands
- navigation destination send
- climate/ventilation controls if present

### Strengths
- richest user-facing feature set
- close to what users expect from the BMW/MINI mobile app
- command support

### Weaknesses
- unofficial
- authentication can be fragile
- backend changes may break flows
- captcha/reauth challenges may occur
- commands can disappear or change without notice

### Recommended wrapper interface
```js
class ConnectedDriveProvider {
  async authenticate() {}
  async listVehicles() {}
  async getVehicleSnapshot(vin) {}
  async lock(vin) {}
  async flashLights(vin) {}
  async honkHorn(vin) {}
  async startClimate(vin) {}
  async stopClimate(vin) {}
  async sendDestination(vin, poi) {}
}
```

### Remote command rules
For each command:
1. check vehicle capability flag
2. check provider auth health
3. enqueue command
4. issue command
5. poll command result or resulting state
6. raise success/failure flow trigger

### Current reality note
Treat ConnectedDrive support as **best-effort** in 2026. Build the app so it remains useful in CarData-only mode if BMW changes authentication or third-party access behavior.

---

## 13. Authentication Design

## 13.1 CarData auth
Use Homey OAuth2 patterns for the official BMW CarData flow.

Recommended:
- dedicated CarData session manager
- token storage in Homey settings / secrets pattern
- refresh token handling
- explicit consent failure messaging

## 13.2 ConnectedDrive auth
Expect:
- region awareness
- short-lived or fragile session state
- re-auth/captcha edge cases
- possible future breakage

Recommended:
- isolated auth module
- minimal session coupling to polling logic
- clear diagnostics to the user
- ability to disable ConnectedDrive without removing the device

---

## 14. OAuth / Auth Flow Diagrams

## 14.1 CarData OAuth flow
```text
User
  ↓
Homey pairing view
  ↓
BMW CarData authorization page
  ↓
User grants consent
  ↓
Authorization code returned
  ↓
Homey exchanges code for token
  ↓
Token stored securely
  ↓
Vehicle discovery
```

## 14.2 ConnectedDrive auth flow (conceptual)
```text
User
  ↓
Homey pairing view
  ↓
ConnectedDrive / MyBMW / MINI auth flow
  ↓
Potential captcha / challenge
  ↓
Session / token acquired
  ↓
Vehicle discovery
  ↓
Periodic revalidation / reauth when needed
```

## 14.3 Hybrid mode
```text
Read request
  ↓
Capability Router
  ├─ Preferred provider for field
  ├─ On failure → fallback provider
  └─ Normalize + cache + publish capability

Command request
  ↓
ConnectedDrive Provider
  ├─ if supported → execute
  └─ else → fail gracefully
```

---

## 15. Example JSON Shapes (Illustrative Only)

These are **normalized examples for development**, not guaranteed raw BMW schemas.

## 15.1 Normalized telemetry snapshot
```json
{
  "vin": "WBA12345678901234",
  "brand": "bmw",
  "model": "320i",
  "odometerKm": 87215,
  "fuelPercent": 54,
  "remainingRangeKm": 481,
  "location": {
    "latitude": 52.3676,
    "longitude": 4.9041,
    "timestamp": "2026-03-10T09:42:00Z"
  },
  "doorsLocked": true,
  "doorOpen": false,
  "windowOpen": false,
  "climateActive": false,
  "lastUpdated": "2026-03-10T09:42:00Z",
  "source": {
    "odometerKm": "cardata",
    "fuelPercent": "cardata",
    "remainingRangeKm": "cardata",
    "doorsLocked": "connecteddrive",
    "doorOpen": "connecteddrive",
    "location": "cardata"
  }
}
```

## 15.2 Remote command result
```json
{
  "command": "flashLights",
  "vin": "WBA12345678901234",
  "provider": "connecteddrive",
  "acceptedAt": "2026-03-10T09:50:00Z",
  "status": "pending",
  "correlationId": "cmd_12345"
}
```

## 15.3 Provider health object
```json
{
  "cardata": {
    "authenticated": true,
    "lastSuccess": "2026-03-10T09:42:00Z",
    "lastError": null
  },
  "connecteddrive": {
    "authenticated": false,
    "lastSuccess": "2026-03-09T22:18:00Z",
    "lastError": "captcha_required"
  }
}
```

---

## 16. Rate-Limit-Safe Polling Strategy

Do not poll every field from every provider every minute.

### Recommended polling classes
| Poll class | Interval | Source |
|---|---|---|
| telemetry base (fuel, odometer, range) | 5–15 min | CarData preferred |
| live-ish status (lock/open state) | 2–10 min | ConnectedDrive if enabled |
| location | 5–15 min | whichever provider is fresher |
| maintenance | 12–24 hr | CarData preferred |
| provider health check | 15–60 min | both as configured |
| command follow-up | immediate short burst | ConnectedDrive only |

### Dynamic polling rules
- When vehicle is **home and idle**, poll less often.
- After a **command**, poll more often for a short window.
- When ConnectedDrive has auth trouble, back off sharply.
- Cache the last successful field-level values and timestamps.

### Suggested backoff algorithm
```text
1st failure: retry after normal interval
2nd consecutive failure: x2 interval
3rd consecutive failure: x4 interval
4th+ consecutive failure: x8 interval and mark provider degraded
```

### Command follow-up polling
Example after `lock vehicle`:
- poll at +15s, +30s, +60s
- then stop and trust last known state if no confirmation

### User-configurable intervals
Expose only a few safe presets:
- Low traffic
- Balanced
- Responsive

Do not let users set extremely aggressive intervals by default.

---

## 17. Error Handling and Fallback Strategy

### Field-level fallback
Preferred approach:
```text
getFuel()
  → try CarData
  → on timeout/auth issue try ConnectedDrive
  → if ConnectedDrive succeeds mark source=connecteddrive
  → if both fail keep last value and mark stale
```

### Command failure behavior
```text
lock()
  → if vehicle does not support remote lock → fail unsupported
  → if ConnectedDrive unavailable → fail unavailable
  → if command accepted but not confirmed → warn pending/unknown
```

### Error categories
- auth expired
- captcha required
- provider unavailable
- rate limited
- unsupported by vehicle
- unsupported by region
- stale data only
- normalization error / schema drift

### User-facing diagnostics page
Include:
- provider health
- last successful poll per provider
- current mode
- vehicle capability flags
- last 5 command results
- last 5 provider errors

This page will save support time.

---

## 18. Homey Code Skeleton (Practical Starting Point)

## 18.1 `driver.js`
```js
'use strict';

const Homey = require('homey');

class VehicleDriver extends Homey.Driver {
  async onInit() {
    this.log('VehicleDriver initialized');
  }

  async onPair(session) {
    session.setHandler('list_devices', async () => {
      // return vehicles discovered during prior pairing steps
      return [];
    });
  }
}

module.exports = VehicleDriver;
```

## 18.2 `device.js`
```js
'use strict';

const Homey = require('homey');

class VehicleDevice extends Homey.Device {
  async onInit() {
    this.log(`Vehicle device initialized: ${this.getName()}`);
    this.vehicleService = this.homey.app.getVehicleService();
    await this.refreshVehicleData();
  }

  async refreshVehicleData() {
    const vin = this.getData().vin;
    const snapshot = await this.vehicleService.getSnapshot(vin, this);

    if (snapshot.fuelPercent != null && this.hasCapability('measure_fuel')) {
      await this.setCapabilityValue('measure_fuel', snapshot.fuelPercent);
    }

    if (snapshot.odometerKm != null && this.hasCapability('meter_distance')) {
      await this.setCapabilityValue('meter_distance', snapshot.odometerKm);
    }

    if (typeof snapshot.doorsLocked === 'boolean' && this.hasCapability('locked')) {
      await this.setCapabilityValue('locked', snapshot.doorsLocked);
    }

    if (this.hasCapability('vehicle_range_km')) {
      await this.setCapabilityValue('vehicle_range_km', snapshot.remainingRangeKm ?? 0);
    }

    if (this.hasCapability('vehicle_provider')) {
      await this.setCapabilityValue('vehicle_provider', snapshot.sourceSummary || 'unknown');
    }
  }
}

module.exports = VehicleDevice;
```

## 18.3 Capability router sketch
```js
class CapabilityRouter {
  constructor({ cardataProvider, connectedDriveProvider }) {
    this.cardata = cardataProvider;
    this.connecteddrive = connectedDriveProvider;
  }

  async getField(vin, field, options = {}) {
    const order = this._getProviderOrder(field, options.mode);

    for (const providerName of order) {
      try {
        const provider = this[providerName];
        const value = await provider.getField(vin, field);
        if (value != null) {
          return { value, provider: providerName };
        }
      } catch (err) {
        // log and continue
      }
    }

    return { value: null, provider: null };
  }

  _getProviderOrder(field, mode) {
    if (mode === 'cardata') return ['cardata'];
    if (mode === 'connecteddrive') return ['connecteddrive'];

    const connecteddriveFirst = new Set([
      'doorsLocked', 'doorOpen', 'windowOpen', 'climateActive'
    ]);

    if (connecteddriveFirst.has(field)) {
      return ['connecteddrive', 'cardata'];
    }

    return ['cardata', 'connecteddrive'];
  }
}
```

---

## 19. Recommended Settings

### Basic settings
- brand
- provider mode
- preferred read provider
- polling preset
- home geofence radius
- low fuel threshold
- low range threshold

### Advanced settings
- force CarData for telemetry
- disable ConnectedDrive commands
- command confirmation polling
- maximum data age before unavailable
- enable debug logging
- expose experimental capabilities

### Debug settings
- show provider source capability
- show data age capability
- diagnostic export

---

## 20. Privacy and Security Notes

Because this app handles location and remote vehicle control:
- request only the permissions needed
- make remote commands opt-in
- document exactly what data is stored locally in Homey
- avoid logging raw auth tokens or sensitive location histories
- consider masking coordinates in normal logs
- allow users to disable command features without removing telemetry

---

## 21. Practical Build Recommendation

For a first release:
1. ship read-heavy support first
2. make Hybrid the default
3. prefer CarData for telemetry
4. treat ConnectedDrive as optional enhancement
5. expose only the most stable remote commands at first:
   - lock
   - flash lights
   - send destination
6. gate horn and climate behind advanced settings until validated

This reduces support risk.

---

## 22. Implementation Priorities

### Phase 1
- pairing
- vehicle discovery
- telemetry capabilities
- source/fallback logic
- device diagnostics

### Phase 2
- lock state/open state
- location/geofence flows
- low fuel/range flows
- maintenance triggers

### Phase 3
- remote commands
- navigation send
- climate controls
- command result triggers

### Phase 4
- trip calculations
- named locations
- smarter polling
- richer MINI/BMW feature detection

---

## 23. Sources to Consult During Implementation

### Homey
- Homey Apps SDK overview
- Drivers & Devices
- Pairing
- Capabilities
- OAuth2
- Custom Pairing Views

### BMW / community
- BMW CarData customer API docs
- BMW CarData API specification
- BMW CarData telematics catalogue
- bimmer_connected documentation
- Home Assistant BMW Connected Drive integration docs
- recent Home Assistant / community issue reports for ConnectedDrive auth changes

---

## 24. Final Recommendation

Build the app around this core principle:

> **CarData is the stable read provider. ConnectedDrive is the rich state and command provider. Hybrid mode gives the best user experience, but the app must remain useful when ConnectedDrive becomes partially unavailable.**

That gives you:
- one clean Homey driver
- support for BMW and MINI
- a safer long-term maintenance path
- a graceful degradation story when BMW backend behavior changes
