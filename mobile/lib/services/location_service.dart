import 'dart:async';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

enum LocationStatus {
  serviceDisabled,
  permissionDenied,
  permissionPermanentlyDenied,
  ready,
}

class LocationService {
  static final LocationService _instance = LocationService._internal();
  factory LocationService() => _instance;
  LocationService._internal();

  StreamSubscription<Position>? _positionStream;
  LatLng? _currentLocation;
  bool _isTracking = false;

  LatLng? get currentLocation => _currentLocation;
  bool get isTracking => _isTracking;

  /// Distinct check for all 3 failure modes
  Future<LocationStatus> checkLocationStatus() async {
    // 1. Check if device location service (GPS) is turned ON in system settings
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    print('[LocationService] System location service enabled: $serviceEnabled');
    if (!serviceEnabled) {
      return LocationStatus.serviceDisabled;
    }

    // 2. Check app permission status
    LocationPermission permission = await Geolocator.checkPermission();
    print('[LocationService] App permission status: $permission');

    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      print('[LocationService] After request permission status: $permission');
      if (permission == LocationPermission.denied) {
        return LocationStatus.permissionDenied;
      }
    }

    if (permission == LocationPermission.deniedForever) {
      print('[LocationService] Location permission permanently denied!');
      return LocationStatus.permissionPermanentlyDenied;
    }

    return LocationStatus.ready;
  }

  /// Open system location toggle settings screen
  Future<bool> openLocationSettings() async {
    return await Geolocator.openLocationSettings();
  }

  /// Open app settings page for permission management
  Future<bool> openAppSettings() async {
    return await Geolocator.openAppSettings();
  }

  /// Start live location tracking stream with single source of truth
  Future<void> startTracking({
    required Function(Position position) onLocationUpdate,
    required Function(String error) onError,
  }) async {
    final status = await checkLocationStatus();
    if (status != LocationStatus.ready) {
      onError('Location status not ready: $status');
      return;
    }

    await stopTracking();
    _isTracking = true;

    final locationSettings = AndroidSettings(
      accuracy: LocationAccuracy.high,
      distanceFilter: 5, // meters
      intervalDuration: const Duration(seconds: 2),
      forceLocationManager: false,
    );

    _positionStream = Geolocator.getPositionStream(locationSettings: locationSettings).listen(
      (Position position) {
        final loc = LatLng(position.latitude, position.longitude);
        _currentLocation = loc;
        print('[LocationService] Live GPS Stream Update: lat=${position.latitude.toStringAsFixed(6)}, lng=${position.longitude.toStringAsFixed(6)}, accuracy=${position.accuracy.toStringAsFixed(1)}m, speed=${position.speed.toStringAsFixed(1)}m/s');
        onLocationUpdate(position);
      },
      onError: (err) {
        print('[LocationService] GPS Stream Error: $err');
        onError(err.toString());
      },
    );
  }

  /// Stop location tracking stream
  Future<void> stopTracking() async {
    _isTracking = false;
    await _positionStream?.cancel();
    _positionStream = null;
  }
}
