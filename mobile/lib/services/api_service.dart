import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:latlong2/latlong.dart';
import '../core/constants/app_config.dart';
import '../data/models/hospital_model.dart';

class ApiService {
  late final Dio _dio;
  final _storage = const FlutterSecureStorage();

  ApiService() {
    _dio = Dio(BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 20),
      receiveTimeout: const Duration(seconds: 20),
      headers: {'Content-Type': 'application/json'},
    ));

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.read(key: 'jwt_token');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        return handler.next(options);
      },
    ));
  }

  // --- Auth Endpoints ---

  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await _dio.post('/api/auth/login', data: {
        'email': email,
        'password': password,
      });
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      print('POST /api/auth/login Failed Status Code: ${e.response?.statusCode}');
      print('POST /api/auth/login Error Body: ${e.response?.data}');
      rethrow;
    }
  }

  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    String? fullName,
    String? name,
    required String role,
    String? vehicleNumber,
    String? confirmPassword,
    String? phone,
  }) async {
    try {
      final payload = {
        'email': email,
        'password': password,
        'fullName': fullName ?? name ?? '',
        'role': role,
        if (vehicleNumber != null && vehicleNumber.isNotEmpty)
          'vehicleNumber': vehicleNumber,
        if (phone != null && phone.isNotEmpty)
          'phone': phone,
      };

      print('POST /api/auth/register Request: $payload');
      final response = await _dio.post('/api/auth/register', data: payload);
      print('POST /api/auth/register Response Status: ${response.statusCode}');
      print('POST /api/auth/register Response Body: ${response.data}');

      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      print('POST /api/auth/register Failed Status Code: ${e.response?.statusCode}');
      print('POST /api/auth/register Error Body: ${e.response?.data}');
      rethrow;
    }
  }

  // --- Ambulance Endpoints ---

  Future<Map<String, dynamic>> createJourney({
    required String destination,
    required double startLatitude,
    required double startLongitude,
    required double destinationLatitude,
    required double destinationLongitude,
    required String routeData,
    required int alertDistanceMeters,
  }) async {
    final response = await _dio.post('/api/ambulance/journey', data: {
      'destination': destination,
      'startLatitude': startLatitude,
      'startLongitude': startLongitude,
      'destinationLatitude': destinationLatitude,
      'destinationLongitude': destinationLongitude,
      'routeData': routeData,
      'alertDistanceMeters': alertDistanceMeters,
    });
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> startJourney({int? alertDistanceMeters}) async {
    final response = await _dio.post('/api/ambulance/journey/start', data: {
      if (alertDistanceMeters != null) 'alertDistanceMeters': alertDistanceMeters,
    });
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> stopJourney() async {
    final response = await _dio.post('/api/ambulance/journey/stop');
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>?> getCurrentJourney() async {
    try {
      final response = await _dio.get('/api/ambulance/journey/current');
      if (response.data is Map<String, dynamic>) {
        final data = response.data as Map<String, dynamic>;
        if (data.containsKey('id')) {
          return data;
        }
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  Future<void> updateAmbulanceLocation(double lat, double lon) async {
    await _dio.post('/api/ambulance/location', data: {
      'latitude': lat,
      'longitude': lon,
    });
  }

  // --- Vehicle Endpoints ---

  Future<void> updateVehicleLocation(double lat, double lon) async {
    await _dio.post('/api/vehicle/location', data: {
      'latitude': lat,
      'longitude': lon,
    });
  }

  Future<List<dynamic>> getActiveVehicleAlerts() async {
    try {
      final response = await _dio.get('/api/vehicle/alerts');
      if (response.data is List) {
        return response.data as List;
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  // --- Geocoding & Routing Services ---

  Future<List<Map<String, dynamic>>> searchDestination(String query, double userLat, double userLon) async {
    print('🔍 [Geocode Search] Searching query: "$query" at ($userLat, $userLon)');

    // 1. Try OpenRouteService Geocoding
    try {
      final response = await Dio().get(
        AppConfig.orsGeocodeUrl,
        queryParameters: {
          'api_key': AppConfig.orsApiKey,
          'text': query,
          'focus.point.lat': userLat,
          'focus.point.lon': userLon,
          'size': 5,
        },
      );
      print('🔍 [ORS Geocode] Status: ${response.statusCode}');

      final features = response.data['features'] as List? ?? [];
      if (features.isNotEmpty) {
        return features.map((f) {
          final props = f['properties'] as Map<String, dynamic>;
          final geom = f['geometry'] as Map<String, dynamic>;
          final coords = geom['coordinates'] as List;
          return {
            'label': props['label'] ?? props['name'] ?? query,
            'name': props['name'] ?? query,
            'latitude': (coords[1] as num).toDouble(),
            'longitude': (coords[0] as num).toDouble(),
          };
        }).toList();
      }
    } catch (e) {
      print('⚠️ [ORS Geocode] Failed or key disallowed: $e. Falling back to Nominatim OSM.');
    }

    // 2. Fallback to OpenStreetMap Nominatim
    try {
      final response = await Dio().get(
        'https://nominatim.openstreetmap.org/search',
        queryParameters: {
          'q': query,
          'format': 'json',
          'limit': 5,
        },
        options: Options(headers: {
          'User-Agent': 'ResQRouteMobileApp/1.0',
        }),
      );
      print('🔍 [Nominatim] Status: ${response.statusCode}, Results: ${response.data.length}');

      final items = response.data as List? ?? [];
      return items.map((item) {
        final Map<String, dynamic> m = item as Map<String, dynamic>;
        final String displayName = m['display_name'] ?? query;
        final List<String> parts = displayName.split(',');
        final String mainName = parts.isNotEmpty ? parts[0].trim() : query;

        return {
          'name': mainName,
          'label': displayName,
          'latitude': double.parse(m['lat'].toString()),
          'longitude': double.parse(m['lon'].toString()),
        };
      }).toList();
    } catch (e) {
      print('❌ [Nominatim Geocode] Failed: $e');
      return [];
    }
  }

  Future<List<LatLng>> fetchRoute({
    required double startLat,
    required double startLon,
    required double destLat,
    required double destLon,
  }) async {
    print('🗺️ [Route Request] Start: ($startLat, $startLon) -> Dest: ($destLat, $destLon)');

    // 1. Try OpenRouteService GeoJSON Directions API
    try {
      final url = '${AppConfig.orsDirectionsUrl}/geojson';
      print('🗺️ [ORS Route] Requesting URL: $url');
      final response = await Dio().post(
        url,
        options: Options(headers: {
          'Authorization': AppConfig.orsApiKey,
          'Content-Type': 'application/json',
        }),
        data: {
          'coordinates': [
            [startLon, startLat],
            [destLon, destLat],
          ]
        },
      );

      print('🗺️ [ORS Route] Status Code: ${response.statusCode}');
      final features = response.data['features'] as List? ?? [];
      if (features.isNotEmpty) {
        final geom = features[0]['geometry'] as Map<String, dynamic>;
        final coords = geom['coordinates'] as List? ?? [];
        final points = coords
            .map((c) => LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble()))
            .toList();

        if (points.isNotEmpty) {
          print('✅ [ORS Route] Successfully parsed ${points.length} route coordinates.');
          return points;
        }
      }
    } catch (e) {
      if (e is DioException) {
        print('⚠️ [ORS Route] Failed HTTP ${e.response?.statusCode}: ${e.response?.data}');
      } else {
        print('⚠️ [ORS Route] Exception: $e');
      }
      print('🗺️ Attempting fallback router (OSRM)...');
    }

    // 2. Fallback to OpenStreetMap OSRM Public Router
    try {
      final osrmUrl =
          'http://router.project-osrm.org/route/v1/driving/$startLon,$startLat;$destLon,$destLat?overview=full&geometries=geojson';
      print('🗺️ [OSRM Route] Requesting URL: $osrmUrl');
      final response = await Dio().get(osrmUrl);

      print('🗺️ [OSRM Route] Status Code: ${response.statusCode}');
      final routes = response.data['routes'] as List? ?? [];
      if (routes.isNotEmpty) {
        final geom = routes[0]['geometry'] as Map<String, dynamic>;
        final coords = geom['coordinates'] as List? ?? [];
        final points = coords
            .map((c) => LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble()))
            .toList();

        if (points.isNotEmpty) {
          print('✅ [OSRM Route] Successfully parsed ${points.length} route coordinates.');
          return points;
        }
      }
    } catch (e) {
      print('❌ [OSRM Route] Failed: $e');
    }

    throw Exception('Unable to calculate route via ORS or OSRM.');
  }

  Future<String?> reverseGeocode(double lat, double lon) async {
    try {
      final response = await Dio().get(
        'https://nominatim.openstreetmap.org/reverse',
        queryParameters: {
          'lat': lat,
          'lon': lon,
          'format': 'json',
        },
        options: Options(headers: {
          'User-Agent': 'ResQRouteMobileApp/1.0',
        }),
      );
      final String? name = response.data['display_name'];
      return name ?? '${lat.toStringAsFixed(4)}, ${lon.toStringAsFixed(4)}';
    } catch (_) {
      return '${lat.toStringAsFixed(4)}, ${lon.toStringAsFixed(4)}';
    }
  }

  // --- Overpass API: Nearby Hospitals ---

  Future<List<HospitalModel>> fetchNearbyHospitals({
    required double lat,
    required double lon,
    double radiusKm = 15.0,
  }) async {
    final int radiusMeters = (radiusKm * 1000).toInt();
    final String query = '''
[out:json][timeout:15];
(
  node["amenity"="hospital"](around:$radiusMeters, $lat, $lon);
  way["amenity"="hospital"](around:$radiusMeters, $lat, $lon);
);
out center 25;
''';

    print('🏥 [Overpass API] Querying nearby hospitals at ($lat, $lon) radius $radiusKm km...');

    final response = await Dio().post(
      'https://overpass-api.de/api/interpreter',
      data: 'data=${Uri.encodeComponent(query)}',
      options: Options(
        contentType: Headers.formUrlEncodedContentType,
        headers: {
          'User-Agent': 'ResQRouteMobileApp/1.0 (Emergency Ambulance Routing)',
        },
      ),
    );

    print('🏥 [Overpass API] Status: ${response.statusCode}');
    final elements = response.data['elements'] as List? ?? [];
    print('🏥 [Overpass API] Found ${elements.length} raw hospital nodes/ways.');

    final userLoc = LatLng(lat, lon);
    const haversine = Distance();

    final List<HospitalModel> hospitals = elements
        .map((e) => HospitalModel.fromOsmJson(e as Map<String, dynamic>, userLoc, haversine))
        .toList();

    // Sort by distance nearest first
    hospitals.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));
    return hospitals;
  }
}
