# 🚑 ResQRoute — Flutter Mobile Application

Real-Time Ambulance Route & Vehicle Danger Alert System — Production-Grade Native Mobile Application (Android APK deliverable & iOS-ready).

## 🚀 Key Features

1. **Native Flutter App (Android APK & iOS-ready)**
   - Built with Material 3, Riverpod state management, Dio REST client, `flutter_map` (OpenStreetMap), and STOMP WebSocket.
   - Branded 3-second cold start splash sequence (Native OS splash + animated Dart splash).

2. **Audible Danger Siren Alert & Vibration**
   - High-volume looping siren tone (`assets/sounds/siren.wav`) + pattern vibration when a vehicle enters an approaching ambulance's alert zone.
   - High-priority full-screen intent Android local notifications for background/locked states.
   - **Silence Siren Control**: Driver can manually mute audio/vibration while maintaining active visual card and live distance readout.

3. **Ambulance-Configurable Alert Distance (1 km to 5 km)**
   - Interactive slider allowing ambulance drivers to configure alert radius between **1.0 km and 5.0 km** (default 2.0 km).
   - Server-validated bounds (1000m–5000m) stored per journey.
   - Translucent red alert zone rendered on both ambulance and vehicle maps.

4. **Divided-Road / Opposite-Carriageway Directional Logic**
   - Carriageway bearing check comparing vehicle's direction of travel against ambulance's forward route bearing.
   - Vehicles traveling in the opposite direction on dual carriageways (~150°–210° angular difference) are filtered out to prevent false sirens.

---

## 📱 APK Installation & Two-Phone Testing

### APK Build Output Location
The release APK is compiled at:
`mobile/build/app/outputs/flutter-apk/app-release.apk`

### Two-Phone Test Procedure
1. Install `app-release.apk` on Phone A and Phone B.
2. Launch app on both devices:
   - **Phone A**: Register / Login as **Ambulance** (Role: AMBULANCE).
   - **Phone B**: Register / Login as **Vehicle** (Role: VEHICLE).
3. **Configure Host IP** (if testing against local Spring Boot backend):
   - Tap `⚙️ Server IP Config` on Login screen and enter `http://<YOUR_LOCAL_WIFI_IP>:8080`.
4. **On Phone A (Ambulance)**:
   - Search for a destination (OpenRouteService geocoding).
   - Adjust **Alert Radius** slider (e.g., 2.0 km).
   - Tap **START EMERGENCY JOURNEY**.
5. **On Phone B (Vehicle)**:
   - Keep vehicle app open or backgrounded.
   - Move within the configured alert radius in the same direction of travel along the route line.
   - **Result**: Phone B receives a loud siren loop sound, vibration pattern, and full-screen danger overlay card.
   - Tap **SILENCE SIREN AUDIO** to mute the sound while keeping live distance readout active.
   - Moving in the opposite direction along a divided road segment will **not** trigger the siren.
