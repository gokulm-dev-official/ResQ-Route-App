import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import '../../core/constants/app_colors.dart';
import '../../core/utils/geo_helpers.dart';
import '../../data/models/hospital_model.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../shared/widgets/custom_button.dart';
import '../../shared/widgets/location_disabled_card.dart';
import '../../shared/widgets/pulsing_marker.dart';
import '../auth/auth_provider.dart';
import '../auth/login_screen.dart';

class AmbulanceScreen extends ConsumerStatefulWidget {
  const AmbulanceScreen({super.key});

  @override
  ConsumerState<AmbulanceScreen> createState() => _AmbulanceScreenState();
}

class _AmbulanceScreenState extends ConsumerState<AmbulanceScreen>
    with WidgetsBindingObserver {
  final MapController _mapController = MapController();
  final TextEditingController _searchController = TextEditingController();
  final ApiService _apiService = ApiService();
  final LocationService _locationService = LocationService();
  final Distance _haversine = const Distance();

  LocationStatus _locationStatus = LocationStatus.ready;
  LatLng _currentLocation = const LatLng(12.9716, 77.5946); // Default Bengaluru
  LatLng? _destinationLocation;
  List<LatLng> _routePoints = [];

  double _alertDistanceKm = 2.0;
  String _journeyStatus = 'NOT_STARTED'; // NOT_STARTED, ACTIVE, COMPLETED
  String? _destinationName;

  bool _isSearching = false;
  bool _isLoadingRoute = false;
  bool _isActionLoading = false;
  bool _isUserPanningMap = false;
  bool _isLocationFixTimeout = false;

  // Nearby Hospitals State (Overpass API)
  List<HospitalModel> _nearbyHospitals = [];
  bool _isLoadingHospitals = false;
  String? _hospitalError;
  HospitalModel? _selectedHospital;
  LatLng? _lastHospitalQueryLocation;
  bool _isHospitalPanelExpanded = false;

  Timer? _locationTimeoutTimer;
  Timer? _searchDebounceTimer;
  List<Map<String, dynamic>> _searchResults = [];

  double? _lastAccuracyMeters;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initAmbulanceState();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _locationTimeoutTimer?.cancel();
    _searchDebounceTimer?.cancel();
    _locationService.stopTracking();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      print('[AmbulanceScreen] App resumed — re-checking location status');
      _initAmbulanceState();
    }
  }

  Future<void> _initAmbulanceState() async {
    await _startLocationStream();

    // Check for active/pending journey from backend
    final currentJourney = await _apiService.getCurrentJourney();
    if (currentJourney != null && mounted) {
      final status = currentJourney['status'] ?? 'NOT_STARTED';
      setState(() {
        _journeyStatus = status;
        if (currentJourney['alertDistanceMeters'] != null) {
          _alertDistanceKm = (currentJourney['alertDistanceMeters'] as num).toDouble() / 1000.0;
        }
      });

      if (status == 'ACTIVE') {
        _startJourneyStreamUpdates();
      }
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

    // Start 15-second timeout timer for GPS fix
    _locationTimeoutTimer?.cancel();
    _locationTimeoutTimer = Timer(const Duration(seconds: 15), () {
      if (mounted && _lastAccuracyMeters == null) {
        setState(() {
          _isLocationFixTimeout = true;
        });
      }
    });

    await _locationService.startTracking(
      onLocationUpdate: (Position pos) {
        if (!mounted) return;
        final newLoc = LatLng(pos.latitude, pos.longitude);

        setState(() {
          _currentLocation = newLoc;
          _lastAccuracyMeters = pos.accuracy;
          _isLocationFixTimeout = false;
        });

        // Auto-follow camera ONLY if user is not manually panning
        if (!_isUserPanningMap) {
          _mapController.move(newLoc, 16.0);
        }

        // Fetch/refresh nearby hospitals if location shifted > 1 km
        if (_lastHospitalQueryLocation == null ||
            _haversine.distance(newLoc, _lastHospitalQueryLocation!) > 1000) {
          _fetchNearbyHospitals();
        }

        if (_journeyStatus == 'ACTIVE') {
          _sendLiveLocationUpdate(pos.latitude, pos.longitude);
        }
      },
      onError: (err) {
        print('[AmbulanceScreen] Location stream error: $err');
      },
    );
  }

  Future<void> _fetchNearbyHospitals({bool force = false}) async {
    if (!mounted || _isLoadingHospitals) return;

    setState(() {
      _isLoadingHospitals = true;
      _hospitalError = null;
    });

    try {
      final hospitals = await _apiService.fetchNearbyHospitals(
        lat: _currentLocation.latitude,
        lon: _currentLocation.longitude,
        radiusKm: 15.0,
      );

      if (mounted) {
        setState(() {
          _nearbyHospitals = hospitals;
          _lastHospitalQueryLocation = _currentLocation;
          _isLoadingHospitals = false;
        });
      }
    } catch (e) {
      print('❌ [AmbulanceScreen] Failed fetching nearby hospitals: $e');
      if (mounted) {
        setState(() {
          _hospitalError = 'Failed loading hospitals nearby.';
          _isLoadingHospitals = false;
        });
      }
    }
  }

  Future<void> _sendLiveLocationUpdate(double lat, double lon) async {
    try {
      await _apiService.updateAmbulanceLocation(lat, lon);
    } catch (e) {
      print('[AmbulanceScreen] Failed sending location update: $e');
    }
  }

  void _onSearchQueryChanged(String query) {
    _searchDebounceTimer?.cancel();
    if (query.trim().isEmpty) {
      setState(() {
        _searchResults = [];
        _isSearching = false;
      });
      return;
    }

    setState(() {
      _isSearching = true;
    });

    _searchDebounceTimer = Timer(const Duration(milliseconds: 400), () async {
      final results = await _apiService.searchDestination(
        query,
        _currentLocation.latitude,
        _currentLocation.longitude,
      );
      if (mounted) {
        setState(() {
          _searchResults = results;
          _isSearching = false;
        });
      }
    });
  }

  void _selectSearchResult(Map<String, dynamic> item) async {
    final destLat = item['latitude'] as double;
    final destLon = item['longitude'] as double;
    final name = item['name'] as String;

    final dest = LatLng(destLat, destLon);

    setState(() {
      _destinationLocation = dest;
      _destinationName = name;
      _searchController.text = name;
      _searchResults = [];
      _selectedHospital = null;
    });

    _fitMapBounds(dest);
    await _calculateRouteToDestination(dest);
  }

  void _selectHospital(HospitalModel hospital) async {
    setState(() {
      _selectedHospital = hospital;
      _destinationLocation = hospital.location;
      _destinationName = hospital.name;
      _searchController.text = hospital.name;
      _searchResults = [];
    });

    _fitMapBounds(hospital.location);
    await _calculateRouteToDestination(hospital.location);
  }

  Future<void> _onMapLongPress(LatLng point) async {
    if (_journeyStatus == 'ACTIVE') return; // Lock destination once active

    setState(() {
      _destinationLocation = point;
      _destinationName = 'Fetching location...';
      _searchController.text = 'Fetching location...';
      _selectedHospital = null;
    });

    _fitMapBounds(point);

    // Reverse geocode tap point
    final address = await _apiService.reverseGeocode(point.latitude, point.longitude);
    if (mounted) {
      setState(() {
        _destinationName = address;
        _searchController.text = address ?? 'Selected Pin';
      });
    }

    await _calculateRouteToDestination(point);
  }

  void _fitMapBounds(LatLng dest) {
    final bounds = LatLngBounds.fromPoints([_currentLocation, dest]);
    _mapController.fitCamera(
      CameraFit.bounds(
        bounds: bounds,
        padding: const EdgeInsets.all(50),
      ),
    );
  }

  Future<void> _calculateRouteToDestination(LatLng dest) async {
    setState(() {
      _isLoadingRoute = true;
    });

    try {
      final points = await _apiService.fetchRoute(
        startLat: _currentLocation.latitude,
        startLon: _currentLocation.longitude,
        destLat: dest.latitude,
        destLon: dest.longitude,
      );

      if (!mounted) return;

      setState(() {
        _routePoints = points;
        _isLoadingRoute = false;
      });
    } catch (e) {
      print('❌ [AmbulanceScreen] Route calculation error: $e');
      if (!mounted) return;

      setState(() {
        _routePoints = [];
        _isLoadingRoute = false;
      });

      // SECTION 1 FIX: Real UI Error State with Retry Button
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Row(
            children: [
              Icon(Icons.error_outline_rounded, color: Colors.white),
              SizedBox(width: 10),
              Expanded(
                child: Text(
                  "Couldn't calculate route — check internet or try again.",
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                ),
              ),
            ],
          ),
          backgroundColor: AppColors.danger,
          duration: const Duration(seconds: 6),
          action: SnackBarAction(
            label: 'RETRY',
            textColor: Colors.white,
            onPressed: () => _calculateRouteToDestination(dest),
          ),
        ),
      );
    }
  }

  Future<void> _startJourney() async {
    if (_destinationLocation == null || _routePoints.isEmpty) return;

    setState(() {
      _isActionLoading = true;
    });

    try {
      final routeJson = _routePoints.map((p) => [p.longitude, p.latitude]).toList().toString();
      await _apiService.createJourney(
        destination: _destinationName ?? 'Emergency Destination',
        startLatitude: _currentLocation.latitude,
        startLongitude: _currentLocation.longitude,
        destinationLatitude: _destinationLocation!.latitude,
        destinationLongitude: _destinationLocation!.longitude,
        routeData: routeJson,
        alertDistanceMeters: (_alertDistanceKm * 1000).toInt(),
      );

      await _apiService.startJourney(alertDistanceMeters: (_alertDistanceKm * 1000).toInt());

      if (mounted) {
        setState(() {
          _journeyStatus = 'ACTIVE';
          _isActionLoading = false;
        });
        _startJourneyStreamUpdates();

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('🚨 Emergency Journey Started! Live location broadcasting active.'),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isActionLoading = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed starting journey: $e')),
        );
      }
    }
  }

  Future<void> _stopJourney() async {
    setState(() {
      _isActionLoading = true;
    });

    try {
      await _apiService.stopJourney();
      if (mounted) {
        setState(() {
          _journeyStatus = 'NOT_STARTED';
          _destinationLocation = null;
          _routePoints = [];
          _destinationName = null;
          _selectedHospital = null;
          _searchController.clear();
          _isActionLoading = false;
        });

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Emergency Journey Completed.'),
            backgroundColor: AppColors.success,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isActionLoading = false;
        });
      }
    }
  }

  void _startJourneyStreamUpdates() {
    _sendLiveLocationUpdate(_currentLocation.latitude, _currentLocation.longitude);
  }

  @override
  Widget build(BuildContext context) {
    final vehicleNumber = ref.watch(authProvider).vehicleNumber ?? 'AMB-UNIT-1';

    return Scaffold(
      backgroundColor: AppColors.surface,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 1,
        title: Row(
          children: [
            const Icon(Icons.medical_services_rounded, color: AppColors.ambulanceAccent),
            const SizedBox(width: 8),
            Text(
              'Ambulance Dashboard',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 16,
                color: AppColors.neutral900,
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
          : Column(
              children: [
                // Top Control Panel & Destination Search Card
                Container(
                  padding: const EdgeInsets.all(16),
                  color: Colors.white,
                  child: Column(
                    children: [
                      // Active Driver Chip
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppColors.ambulanceAccent.withOpacity(0.12),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.badge_rounded, color: AppColors.ambulanceAccent, size: 16),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            vehicleNumber,
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                          ),
                          const Spacer(),
                          if (_lastAccuracyMeters != null)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: AppColors.success.withOpacity(0.12),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                'GPS (±${_lastAccuracyMeters!.toStringAsFixed(1)}m)',
                                style: const TextStyle(
                                  color: AppColors.success,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 11,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 12),

                      // Google-Maps-Style Destination Search Bar
                      if (_journeyStatus != 'ACTIVE') ...[
                        TextField(
                          controller: _searchController,
                          onChanged: _onSearchQueryChanged,
                          decoration: InputDecoration(
                            hintText: 'Search hospital or destination address...',
                            hintStyle: TextStyle(color: AppColors.neutral700, fontSize: 13),
                            prefixIcon: const Icon(Icons.search_rounded, color: AppColors.primary),
                            suffixIcon: _searchController.text.isNotEmpty
                                ? IconButton(
                                    icon: const Icon(Icons.clear_rounded, size: 18),
                                    onPressed: () {
                                      _searchController.clear();
                                      setState(() {
                                        _searchResults = [];
                                      });
                                    },
                                  )
                                : null,
                            filled: true,
                            fillColor: AppColors.surface,
                            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                              borderSide: BorderSide.none,
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),

                        // Search Results Dropdown Card
                        if (_isSearching)
                          const Padding(
                            padding: EdgeInsets.all(8.0),
                            child: LinearProgressIndicator(color: AppColors.primary),
                          ),
                        if (_searchResults.isNotEmpty)
                          Container(
                            constraints: const BoxConstraints(maxHeight: 180),
                            margin: const EdgeInsets.only(top: 4),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: AppColors.neutral200),
                              boxShadow: const [BoxShadow(color: Colors.black12, blurRadius: 10)],
                            ),
                            child: ListView.separated(
                              shrinkWrap: true,
                              itemCount: _searchResults.length,
                              separatorBuilder: (_, __) => const Divider(height: 1),
                              itemBuilder: (context, index) {
                                final item = _searchResults[index];
                                return ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.location_on_rounded, color: AppColors.danger),
                                  title: Text(item['name'], style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                                  subtitle: Text(item['label'], maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)),
                                  onTap: () => _selectSearchResult(item),
                                );
                              },
                            ),
                          ),
                      ],

                      // Alert Distance Slider
                      const SizedBox(height: 12),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text('Along-Route Alert Distance', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 12)),
                          Text('${_alertDistanceKm.toStringAsFixed(1)} km', style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.danger, fontSize: 12)),
                        ],
                      ),
                      Slider(
                        value: _alertDistanceKm,
                        min: 1.0,
                        max: 5.0,
                        divisions: 8,
                        activeColor: AppColors.danger,
                        onChanged: (val) {
                          setState(() {
                            _alertDistanceKm = val;
                          });
                        },
                      ),

                      // Start / Stop Journey Button
                      if (_journeyStatus == 'ACTIVE')
                        CustomButton(
                          text: 'STOP EMERGENCY JOURNEY',
                          backgroundColor: AppColors.danger,
                          icon: Icons.stop_circle_rounded,
                          isLoading: _isActionLoading,
                          onPressed: _stopJourney,
                        )
                      else
                        CustomButton(
                          text: _isLoadingRoute ? 'Calculating Route...' : 'START EMERGENCY JOURNEY',
                          backgroundColor: _routePoints.isNotEmpty ? AppColors.ambulanceAccent : AppColors.neutral400,
                          icon: Icons.play_arrow_rounded,
                          isLoading: _isActionLoading || _isLoadingRoute,
                          onPressed: _routePoints.isNotEmpty ? _startJourney : null,
                        ),
                    ],
                  ),
                ),

                // Location Timeout Banner
                if (_isLocationFixTimeout)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    color: AppColors.warning.withOpacity(0.15),
                    child: Row(
                      children: [
                        const Icon(Icons.gps_fixed_rounded, color: AppColors.warning, size: 16),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Still acquiring GPS fix — make sure you are not indoors.',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.neutral900),
                          ),
                        ),
                        TextButton(
                          onPressed: _startLocationStream,
                          child: const Text('RETRY', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                        ),
                      ],
                    ),
                  ),

                // Map View
                Expanded(
                  child: Stack(
                    children: [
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
                          onLongPress: (tapPosition, point) => _onMapLongPress(point),
                        ),
                        children: [
                          TileLayer(
                            urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                            userAgentPackageName: 'com.resqroute.mobile',
                          ),

                          // Base & Highlighted Forward Alert Route Polylines
                          if (_routePoints.isNotEmpty)
                            PolylineLayer(
                              polylines: [
                                Polyline(
                                  points: _routePoints,
                                  strokeWidth: 5.0,
                                  color: AppColors.primary,
                                ),
                                if (_journeyStatus == 'ACTIVE')
                                  Polyline(
                                    points: GeoHelpers.getForwardAlertSegment(
                                      currentPos: _currentLocation,
                                      routePoints: _routePoints,
                                      alertDistanceMeters: _alertDistanceKm * 1000.0,
                                    ),
                                    strokeWidth: 8.0,
                                    color: AppColors.danger,
                                  ),
                              ],
                            ),

                          // Map Markers
                          MarkerLayer(
                            markers: [
                              // Ambulance Live Location Marker
                              Marker(
                                point: _currentLocation,
                                width: 50,
                                height: 50,
                                child: const PulsingMarker(
                                  color: AppColors.ambulanceAccent,
                                  icon: Icons.medical_services_rounded,
                                ),
                              ),

                              // Nearby Hospital Map Markers (Overpass API)
                              ..._nearbyHospitals.map(
                                (h) => Marker(
                                  point: h.location,
                                  width: 38,
                                  height: 38,
                                  child: GestureDetector(
                                    onTap: () => _selectHospital(h),
                                    child: Container(
                                      decoration: BoxDecoration(
                                        color: _selectedHospital?.id == h.id
                                            ? AppColors.danger
                                            : Colors.blue.shade700,
                                        shape: BoxShape.circle,
                                        border: Border.all(color: Colors.white, width: 2),
                                        boxShadow: const [
                                          BoxShadow(color: Colors.black26, blurRadius: 4)
                                        ],
                                      ),
                                      child: const Icon(
                                        Icons.local_hospital_rounded,
                                        color: Colors.white,
                                        size: 20,
                                      ),
                                    ),
                                  ),
                                ),
                              ),

                              // Destination Marker
                              if (_destinationLocation != null && _selectedHospital == null)
                                Marker(
                                  point: _destinationLocation!,
                                  width: 44,
                                  height: 44,
                                  child: const Icon(
                                    Icons.location_on_rounded,
                                    color: AppColors.danger,
                                    size: 44,
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),

                      // Floating Action Button: Recenter Map / My Location
                      Positioned(
                        right: 16,
                        top: 16,
                        child: FloatingActionButton(
                          heroTag: 'recenter_ambulance_map',
                          backgroundColor: _isUserPanningMap ? Colors.white : AppColors.primary,
                          foregroundColor: _isUserPanningMap ? AppColors.primary : Colors.white,
                          onPressed: () {
                            _mapController.move(_currentLocation, 16.0);
                            setState(() {
                              _isUserPanningMap = false;
                            });
                          },
                          child: const Icon(Icons.my_location_rounded),
                        ),
                      ),

                      // Collapsible Nearby Hospitals Bottom Sheet (Section 3)
                      Positioned(
                        left: 12,
                        right: 12,
                        bottom: 12,
                        child: Container(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            boxShadow: const [
                              BoxShadow(color: Colors.black26, blurRadius: 12, offset: Offset(0, 4))
                            ],
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              // Sheet Header Toggle
                              InkWell(
                                onTap: () {
                                  setState(() {
                                    _isHospitalPanelExpanded = !_isHospitalPanelExpanded;
                                  });
                                },
                                borderRadius: BorderRadius.circular(18),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.local_hospital_rounded, color: Colors.blue, size: 22),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Text(
                                          'Nearby Hospitals (${_nearbyHospitals.length})',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.bold,
                                            fontSize: 14,
                                            color: AppColors.neutral900,
                                          ),
                                        ),
                                      ),
                                      if (_isLoadingHospitals)
                                        const SizedBox(
                                          width: 16,
                                          height: 16,
                                          child: CircularProgressIndicator(strokeWidth: 2),
                                        )
                                      else
                                        IconButton(
                                          icon: const Icon(Icons.refresh_rounded, size: 18),
                                          onPressed: () => _fetchNearbyHospitals(force: true),
                                        ),
                                      Icon(
                                        _isHospitalPanelExpanded
                                            ? Icons.keyboard_arrow_down_rounded
                                            : Icons.keyboard_arrow_up_rounded,
                                        color: AppColors.neutral700,
                                      ),
                                    ],
                                  ),
                                ),
                              ),

                              // Expanded List Body
                              if (_isHospitalPanelExpanded) ...[
                                const Divider(height: 1),
                                if (_isLoadingHospitals)
                                  const Padding(
                                    padding: EdgeInsets.all(20),
                                    child: Center(
                                      child: Column(
                                        children: [
                                          CircularProgressIndicator(),
                                          SizedBox(height: 10),
                                          Text('Searching OpenStreetMap for nearby hospitals...'),
                                        ],
                                      ),
                                    ),
                                  )
                                else if (_hospitalError != null)
                                  Padding(
                                    padding: const EdgeInsets.all(16),
                                    child: Row(
                                      children: [
                                        const Icon(Icons.error_outline_rounded, color: AppColors.danger),
                                        const SizedBox(width: 8),
                                        Expanded(child: Text(_hospitalError!)),
                                        TextButton(
                                          onPressed: () => _fetchNearbyHospitals(force: true),
                                          child: const Text('RETRY'),
                                        )
                                      ],
                                    ),
                                  )
                                else if (_nearbyHospitals.isEmpty)
                                  const Padding(
                                    padding: EdgeInsets.all(20),
                                    child: Center(
                                      child: Text(
                                        'No hospitals found within 15 km.',
                                        style: TextStyle(color: AppColors.neutral700),
                                      ),
                                    ),
                                  )
                                else
                                  Container(
                                    constraints: const BoxConstraints(maxHeight: 220),
                                    child: ListView.separated(
                                      shrinkWrap: true,
                                      itemCount: _nearbyHospitals.length,
                                      separatorBuilder: (_, __) => const Divider(height: 1),
                                      itemBuilder: (context, index) {
                                        final h = _nearbyHospitals[index];
                                        final isSelected = _selectedHospital?.id == h.id;

                                        final Color badgeColor = h.category == 'Government'
                                            ? Colors.blue.shade700
                                            : h.category == 'Private'
                                                ? Colors.purple.shade700
                                                : Colors.grey.shade700;

                                        return ListTile(
                                          dense: true,
                                          selected: isSelected,
                                          selectedTileColor: Colors.blue.shade50,
                                          leading: CircleAvatar(
                                            backgroundColor: badgeColor.withOpacity(0.12),
                                            child: Icon(Icons.local_hospital_rounded, color: badgeColor, size: 18),
                                          ),
                                          title: Text(
                                            h.name,
                                            style: TextStyle(
                                              fontWeight: FontWeight.bold,
                                              fontSize: 13,
                                              color: isSelected ? badgeColor : AppColors.neutral900,
                                            ),
                                          ),
                                          subtitle: Text(
                                            '${h.distanceKm.toStringAsFixed(1)} km away',
                                            style: const TextStyle(fontSize: 11),
                                          ),
                                          trailing: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                            decoration: BoxDecoration(
                                              color: badgeColor.withOpacity(0.12),
                                              borderRadius: BorderRadius.circular(10),
                                            ),
                                            child: Text(
                                              h.category,
                                              style: TextStyle(
                                                color: badgeColor,
                                                fontWeight: FontWeight.bold,
                                                fontSize: 10,
                                              ),
                                            ),
                                          ),
                                          onTap: () => _selectHospital(h),
                                        );
                                      },
                                    ),
                                  ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}
