import 'package:latlong2/latlong.dart';

class HospitalModel {
  final String id;
  final String name;
  final LatLng location;
  final String category; // Government, Private, or Hospital
  final double distanceKm;

  HospitalModel({
    required this.id,
    required this.name,
    required this.location,
    required this.category,
    required this.distanceKm,
  });

  factory HospitalModel.fromOsmJson(Map<String, dynamic> element, LatLng userLocation, Distance haversine) {
    final tags = element['tags'] as Map<String, dynamic>? ?? {};
    final String name = tags['name'] ?? tags['official_name'] ?? 'Unnamed Hospital';

    final double lat = (element['lat'] as num?)?.toDouble() ??
        (element['center'] as Map<String, dynamic>?)?['lat']?.toDouble() ??
        userLocation.latitude;

    final double lon = (element['lon'] as num?)?.toDouble() ??
        (element['center'] as Map<String, dynamic>?)?['lon']?.toDouble() ??
        userLocation.longitude;

    final loc = LatLng(lat, lon);
    final double distMeters = haversine.distance(userLocation, loc);
    final double distKm = distMeters / 1000.0;

    // Best effort classification for operator/ownership
    final String opType = (tags['operator:type'] ?? tags['operator'] ?? tags['ownership'] ?? '').toString().toLowerCase();
    String cat = 'Hospital';
    if (opType.contains('gov') || opType.contains('public') || opType.contains('state')) {
      cat = 'Government';
    } else if (opType.contains('priv') || opType.contains('corporate')) {
      cat = 'Private';
    }

    return HospitalModel(
      id: element['id']?.toString() ?? '${lat}_$lon',
      name: name,
      location: loc,
      category: cat,
      distanceKm: distKm,
    );
  }
}
