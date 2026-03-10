# BMW & MINI Connected

[![Homey App Store](https://img.shields.io/badge/Homey-App%20Store-blue)](https://homey.app/a/com.bmwgroup.connected/)
[![License](https://img.shields.io/github/license/rcoemans/com.bmwgroup.connected)](https://github.com/rcoemans/com.bmwgroup.connected/blob/main/LICENSE)

Connect your BMW or MINI to Homey using BMW CarData and ConnectedDrive, with optional hybrid fallback between official telemetry and richer vehicle services.

## Disclaimer

This app is not affiliated with, endorsed by, or connected to BMW Group, BMW AG, or any of their subsidiaries. "BMW", "MINI", "ConnectedDrive", and "CarData" are trademarks of BMW AG. Use this app at your own risk.

## Supported Vehicles

This app supports BMW and MINI vehicles that are compatible with:

- **BMW CarData** — Official read-only telemetry API for newer BMW models
- **BMW ConnectedDrive** — Richer vehicle status and remote services via the MyBMW/MINI backend

The app can operate in three provider modes:

- **CarData only** — Stable, official telemetry (read-only)
- **ConnectedDrive only** — Full status and remote commands
- **Hybrid (recommended)** — Uses both providers with automatic fallback

## Requirements

- Homey Pro (firmware ≥ 10.0.0)
- A BMW or MINI vehicle with an active Connected Services subscription
- A My BMW or MINI Connected account

## Installation

1. Install the app from the [Homey App Store](https://homey.app/a/com.bmwgroup.connected/)
2. Add a new device and select **BMW Group Vehicle**
3. Select your brand (BMW or MINI)
4. Sign in with your My BMW / MINI Connected credentials
5. Select your vehicle from the list

## Setup

After adding your vehicle, configure these settings in the device settings panel:

- **Provider mode** — Choose between CarData, ConnectedDrive, or Hybrid
- **Preferred read provider** — In Hybrid mode, select which provider to use first for telemetry
- **Polling frequency** — How often data is refreshed (Low / Balanced / Responsive)
- **Thresholds** — Configure low fuel, low range, and data staleness alerts
- **Remote commands** — Enable or disable remote vehicle commands (disabled by default)

## Capabilities

The following data is available depending on your vehicle and provider:

| Capability | Description | CarData | ConnectedDrive |
|---|---|---|---|
| Fuel level | Current fuel level (%) | ✓ | ✓ |
| Battery level | EV/PHEV battery level (%) | ✓ | ✓ |
| Remaining range | Total remaining range (km) | ✓ | ✓ |
| Fuel range | Range on fuel only (km) | ✓ | ✓ |
| Electric range | Range on electric only (km) | ✓ | ✓ |
| Odometer | Total distance driven (km) | ✓ | ✓ |
| Lock state | Whether the vehicle is locked | — | ✓ |
| Doors/access | Whether any door or access point is open | — | ✓ |
| Windows | Whether any window is open | — | ✓ |
| Trunk | Whether trunk/tailgate is open | — | ✓ |
| Hood | Whether the hood/bonnet is open | — | ✓ |
| Climate | Whether climate control is active | — | ✓ |
| Location | GPS position of the vehicle | ✓ | ✓ |
| Temperature | Current temperature reading | — | ✓ |

## Remote Commands

When using ConnectedDrive with remote commands enabled:

- **Lock vehicle** — Remotely lock your vehicle
- **Flash lights** — Flash the vehicle's lights
- **Honk horn** — Sound the horn
- **Start/Stop climate** — Control climate or ventilation
- **Send destination** — Send a destination to the navigation system

> **Note:** Remote unlock is intentionally disabled for safety reasons.

## Flow Cards

### Triggers (WHEN...)

- Vehicle data updated
- Vehicle became available / unavailable
- Vehicle switched to fallback provider
- Vehicle location changed
- Remaining range dropped below threshold
- Climate control started / stopped
- Remote command succeeded / failed
- *(Auto-generated)* Fuel level / Battery level / Temperature changed or crossed threshold
- *(Auto-generated)* Vehicle locked / unlocked
- *(Auto-generated)* Door/access alarm on / off

### Conditions (AND...)

- Vehicle is / is not locked
- Vehicle is / is not available
- Vehicle data is / is not fresh (with max age parameter)
- Vehicle is / is not using fallback provider
- A door is / is not open
- Trunk is / is not open
- A window is / is not open
- Fuel level comparison (greater than, less than, etc.)
- Battery level comparison
- Remaining range comparison
- Climate control is / is not active

### Actions (THEN...)

- Refresh vehicle data
- Lock vehicle
- Flash lights
- Honk horn
- Start / Stop climate control
- Send destination to vehicle
- Switch provider mode
- Reset trip distance

## Device Settings

| Setting | Description | Default |
|---|---|---|
| Provider mode | CarData / ConnectedDrive / Hybrid | Hybrid |
| Preferred read provider | Primary telemetry source in Hybrid mode | CarData |
| Polling frequency | Low (15 min) / Balanced (10 min) / Responsive (5 min) | Balanced |
| Low fuel threshold | Fuel % for low fuel warning | 15% |
| Low range threshold | Range (km) for low range warning | 50 km |
| Data stale threshold | Minutes before data is considered stale | 60 min |
| Enable remote commands | Allow remote vehicle commands | Off |
| Enable debug logging | Detailed logging for troubleshooting | Off |

## Architecture

The app uses a multi-provider architecture:

```
Homey Device ↔ Capability Router ↔ CarData Provider
                                 ↔ ConnectedDrive Provider
```

- **Capability Router** — Merges data from multiple providers, handles fallback
- **CarData Provider** — Official BMW CarData API (OAuth2, read-only)
- **ConnectedDrive Provider** — MyBMW/MINI backend (session auth, read + commands)
- **Rate Limiter** — Exponential backoff on failures
- **Cache** — TTL-based response caching to reduce API calls

## Known Limitations

- Remote unlock is intentionally disabled for safety
- CarData is read-only and does not support remote commands
- ConnectedDrive authentication may require periodic re-authentication
- Vehicle data freshness depends on the vehicle's own reporting frequency
- Not all capabilities are available for all vehicle models
- Older vehicles may not support all features

## Security Considerations

- Credentials are stored securely in Homey's encrypted settings store
- OAuth tokens are refreshed automatically
- Remote commands require explicit opt-in via device settings
- No data is transmitted to third-party servers

## Credits

This app is a co-creation between **Robert Coemans** and **Claude** (Anthropic), built using **[Windsurf](https://windsurf.com)** — an AI-powered IDE for collaborative software development.

If you like this, consider [buying me a coffee](https://buymeacoffee.com/kabxpqqg7z).

Pull requests and issue reports are welcome on [GitHub](https://github.com/rcoemans/com.bmwgroup.connected/issues).
