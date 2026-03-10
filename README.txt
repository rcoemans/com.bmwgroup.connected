This app supports BMW Group vehicles using the official BMW CarData API for stable read-only telemetry, and the ConnectedDrive backend for richer vehicle status and remote services where available.

The app can run in three modes: CarData only, ConnectedDrive only, or Hybrid (recommended) — which uses both providers with automatic fallback.

Features may include (depending on vehicle model and provider):
- Fuel level, battery level, and remaining range
- Odometer reading
- Lock state, doors, windows, trunk, and hood status
- Climate control status
- Vehicle location (GPS)
- Remote commands: lock, flash lights, honk horn, start/stop climate, and send destination to navigation

Setup:
1. Add a new device and select "BMW Group Vehicle"
2. Select your brand (BMW or MINI)
3. Sign in with your My BMW / MINI Connected credentials
4. Select your vehicle from the discovered list
5. Configure provider mode, polling frequency, and thresholds in device settings

Requirements:
- Homey Pro with firmware 10.0.0 or higher
- A BMW or MINI with an active Connected Services subscription
- A My BMW or MINI Connected account

Known limitations:
- Remote unlock is intentionally disabled for safety reasons
- CarData is read-only and does not support remote commands
- Not all capabilities are available for all vehicle models
- Vehicle data freshness depends on the vehicle's own reporting frequency
