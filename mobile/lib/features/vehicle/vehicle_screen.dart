import 'dart:async';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import '../../core/constants/app_colors.dart';
import '../../core/utils/geo_helpers.dart';
import '../../services/alert_audio_service.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../services/websocket_service.dart';
import '../../shared/widgets/location_disabled_card.dart';
import '../../shared/widgets/pulsing_marker.dart';
import '../auth/auth_provider.dart';
import '../auth/login_screen.dart';

class VehicleScreen extends ConsumerStatefulWidget {
  const VehicleScreen({super.key});

  @override
  ConsumerState<VehicleScreen> createState() => _VehicleScreenState();
}

class _VehicleScreenState extends ConsumerState<VehicleScreen>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  final MapController _mapController = MapController();
  final ApiService _apiService = ApiService();
  final LocationService _locationService = LocationService();
  final WebSocketService _webSocketService = WebSocketService();
  final AlertAudioService _alertAudioService = AlertAudioService();

  LocationStatus _locationStatus = LocationStatus.ready;
  LatLng _currentLocation = const LatLng(12.9716, 77.5946); // Default location
  LatLng? _ambulanceLocation;

  bool _isAlertActive = false;
  bool _isSilenced = false;
  bool _isUserPanningMap = false;
  String _ambulanceNumber = '';
  double _ambulanceDistanceMeters = 0.0;
  String _alertMessage = '';

  late AnimationController _alertCardController;
  late Animation<Offset> _alertCardSlide;

  double _lastAccuracyMeters = 0.0;
  int? _subscribedAmbulanceId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _alertCardController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );

    _alertCardSlide = Tween<Offset>(
      begin: const Offset(0, -1.2),
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _alertCardController,
      curve: Curves.easeOutCubic,
    ));

    _initVehicleSession();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _alertCardController.dispose();
    _locationService.stopTracking();
    _webSocketService.disconnect();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      print('[VehicleScreen] App resumed — re-checking location status');
      _initVehicleSession();
    }
  }

  Future<void> _initVehicleSession() async {
    await _alertAudioService.initialize();
    await _startLocationStream();

    // Connect WebSocket for vehicle alerts
    final userId = ref.read(authProvider).userId;
    if (userId != null) {
      _webSocketService.connect(
        onConnected: () {
          print('[VehicleScreen] STOMP connected — subscribing to /topic/alerts/$userId');
          _webSocketService.subscribe('/topic/alerts/$userId', _handleIncomingAlert);
        },
        onError: (err) {
          print('[VehicleScreen] STOMP Connection error: $err');
        },
      );
    }
  }

  Future<void> _startLocationStream() async {
    final status = await _locationService.checkLocationStatus();
    if (!mounted) return;

    setState(() {
      _locationStatus = status;
    });

    if (status != LocationStatus.ready) {
      return;
    }

    await _locationService.startTracking(
      onLocationUpdate: (Position pos) {
        if (!mounted) return;
        final loc = LatLng(pos.latitude, pos.longitude);

        setState(() {
          _currentLocation = loc;
          _lastAccuracyMeters = pos.accuracy;
        });

        if (!_isUserPanningMap) {
          _mapController.move(loc, 15.0);
        }

        _apiService.updateVehicleLocation(loc.latitude, loc.longitude);
      },
      onError: (err) {
        print('[VehicleScreen] Location stream error: $err');
      },
    );
  }

  void _handleIncomingAlert(dynamic messageData) {
    if (!mounted) return;

    final String status = messageData['status'] ?? 'CLEAR';
    final double dist = (messageData['distanceMeters'] as num?)?.toDouble() ?? 0.0;
    final String ambNum = messageData['ambulanceVehicleNumber'] ?? 'Ambulance';
    final int? ambId = messageData['ambulanceId'] as int?;

    if (status == 'DANGER') {
      setState(() {
        _isAlertActive = true;
        _ambulanceDistanceMeters = dist;
        _ambulanceNumber = ambNum;
        _alertMessage = messageData['message'] ?? 'Ambulance $ambNum is approaching along your route!';
      });

      _alertCardController.forward();
      if (!_isSilenced) {
        _alertAudioService.startSirenAlert(
          ambulanceNumber: ambNum,
          distanceKm: dist / 1000.0,
          isForeground: true,
        );
      }

      // Dynamic STOMP subscription to live ambulance location
      if (ambId != null && ambId != _subscribedAmbulanceId) {
        _subscribedAmbulanceId = ambId;
        _webSocketService.subscribe('/topic/ambulance/$ambId', (ambLocationData) {
          if (!mounted) return;
          final double ambLat = (ambLocationData['latitude'] as num).toDouble();
          final double ambLon = (ambLocationData['longitude'] as num).toDouble();
          setState(() {
            _ambulanceLocation = LatLng(ambLat, ambLon);
          });
        });
      }
    } else {
      // Clear Alert State
      setState(() {
        _isAlertActive = false;
        _isSilenced = false;
        _ambulanceLocation = null;
        _subscribedAmbulanceId = null;
      });

      _alertCardController.reverse();
      _alertAudioService.stopSirenAlert();
    }
  }

  void _toggleAudioSilence() {
    setState(() {
      _isSilenced = !_isSilenced;
    });

    if (_isSilenced) {
      _alertAudioService.silenceSiren();
    } else if (_isAlertActive) {
      _alertAudioService.startSirenAlert(
        ambulanceNumber: _ambulanceNumber,
        distanceKm: _ambulanceDistanceMeters / 1000.0,
        isForeground: true,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surface,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 1,
        title: Row(
          children: [
            const Icon(Icons.directions_car_rounded, color: AppColors.vehicleAccent),
            const SizedBox(width: 8),
            Text(
              'ResQRoute',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: AppColors.neutral900,
              ),
            ),
            const Spacer(),

            // Danger Alert Badge
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: _isAlertActive
                    ? AppColors.danger.withOpacity(0.15)
                    : AppColors.success.withOpacity(0.15),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: _isAlertActive ? AppColors.danger : AppColors.success,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    _isAlertActive ? 'DANGER ALERT' : 'ALL CLEAR',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: _isAlertActive ? AppColors.danger : AppColors.success,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: AppColors.neutral700),
            onPressed: () async {
              final navigator = Navigator.of(context);
              await ref.read(authProvider.notifier).logout();
              navigator.pushReplacement(
                MaterialPageRoute(builder: (_) => const LoginScreen()),
              );
            },
          ),
        ],
      ),
      body: _locationStatus != LocationStatus.ready
          ? LocationDisabledCard(
              status: _locationStatus,
              onRetry: _startLocationStream,
            )
          : Stack(
              children: [
                // OpenStreetMap View
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: _currentLocation,
                    initialZoom: 15.0,
                    onPositionChanged: (position, hasGesture) {
                      if (hasGesture) {
                        setState(() {
                          _isUserPanningMap = true;
                        });
                      }
                    },
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.resqroute.mobile',
                    ),

                    // Markers
                    MarkerLayer(
                      markers: [
                        // Vehicle's Own Marker
                        Marker(
                          point: _currentLocation,
                          width: 32,
                          height: 32,
                          child: Container(
                            decoration: BoxDecoration(
                              color: AppColors.vehicleAccent,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 3),
                              boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 6)],
                            ),
                            child: const Icon(
                              Icons.navigation_rounded,
                              color: Colors.white,
                              size: 16,
                            ),
                          ),
                        ),

                        // Approaching Ambulance Marker (Pulsing Red)
                        if (_ambulanceLocation != null)
                          Marker(
                            point: _ambulanceLocation!,
                            width: 54,
                            height: 54,
                            child: const PulsingMarker(
                              color: AppColors.danger,
                              icon: Icons.medical_services_rounded,
                            ),
                          ),
                      ],
                    ),
                  ],
                ),

                // Recenter FAB
                Positioned(
                  right: 16,
                  bottom: 120,
                  child: FloatingActionButton(
                    heroTag: 'recenter_vehicle_map',
                    backgroundColor: _isUserPanningMap ? Colors.white : AppColors.primary,
                    foregroundColor: _isUserPanningMap ? AppColors.primary : Colors.white,
                    onPressed: () {
                      _mapController.move(_currentLocation, 15.0);
                      setState(() {
                        _isUserPanningMap = false;
                      });
                    },
                    child: const Icon(Icons.my_location_rounded),
                  ),
                ),

                // Danger Alert Slide-Down Card
                SlideTransition(
                  position: _alertCardSlide,
                  child: Container(
                    width: double.infinity,
                    margin: const EdgeInsets.all(16),
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.danger,
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.danger.withOpacity(0.5),
                          blurRadius: 20,
                          spreadRadius: 2,
                          offset: const Offset(0, 8),
                        )
                      ],
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.2),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.warning_amber_rounded,
                                color: Colors.white,
                                size: 32,
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    '🚨 AMBULANCE APPROACHING',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w900,
                                      fontSize: 16,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    _alertMessage.isNotEmpty
                                        ? _alertMessage
                                        : 'Ambulance $_ambulanceNumber is ahead on your path!',
                                    style: TextStyle(
                                      color: Colors.white.withOpacity(0.9),
                                      fontSize: 13,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),

                        // Distance readout
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.15),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'ALONG-ROUTE DISTANCE',
                                style: TextStyle(
                                  color: Colors.white70,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 11,
                                ),
                              ),
                              Text(
                                GeoHelpers.formatDistance(_ambulanceDistanceMeters),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w900,
                                  fontSize: 18,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),

                        // Mute Audio Toggle Button
                        SizedBox(
                          width: double.infinity,
                          height: 44,
                          child: OutlinedButton.icon(
                            onPressed: _toggleAudioSilence,
                            style: OutlinedButton.styleFrom(
                              foregroundColor: Colors.white,
                              side: const BorderSide(color: Colors.white, width: 1.5),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            icon: Icon(
                              _isSilenced ? Icons.volume_off_rounded : Icons.volume_up_rounded,
                              size: 20,
                            ),
                            label: Text(
                              _isSilenced ? 'UNMUTE ALARM' : 'SILENCE ALARM',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}
