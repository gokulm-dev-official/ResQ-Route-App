import 'package:latlong2/latlong.dart';

class GeoHelpers {
  static const Distance _distance = Distance();

  /// Format distance in meters or kilometers for UI readout
  static String formatDistance(double meters) {
    if (meters < 1000) {
      return '${meters.toStringAsFixed(0)} m';
    } else {
      return '${(meters / 1000).toStringAsFixed(1)} km';
    }
  }

  /// Calculate forward route polyline segment from current ambulance position
  /// up to [alertDistanceMeters] along the polyline points.
  static List<LatLng> getForwardAlertSegment({
    required LatLng currentPos,
    required List<LatLng> routePoints,
    required double alertDistanceMeters,
  }) {
    if (routePoints.isEmpty) return [];
    if (routePoints.length == 1) return [currentPos];

    // 1. Find nearest route point / segment to current position
    int nearestIndex = 0;
    double minDistance = double.infinity;
    double bestT = 0.0;

    for (int i = 0; i < routePoints.length - 1; i++) {
      final p1 = routePoints[i];
      final p2 = routePoints[i + 1];

      final segVectorX = p2.longitude - p1.longitude;
      final segVectorY = p2.latitude - p1.latitude;
      final segLenSq = segVectorX * segVectorX + segVectorY * segVectorY;

      double t = 0.0;
      if (segLenSq > 1e-12) {
        t = ((currentPos.longitude - p1.longitude) * segVectorX +
                (currentPos.latitude - p1.latitude) * segVectorY) /
            segLenSq;
        t = t.clamp(0.0, 1.0);
      }

      final snapLon = p1.longitude + t * segVectorX;
      final snapLat = p1.latitude + t * segVectorY;
      final dist = _distance.as(
        LengthUnit.Meter,
        currentPos,
        LatLng(snapLat, snapLon),
      );

      if (dist < minDistance) {
        minDistance = dist;
        nearestIndex = i;
        bestT = t;
      }
    }

    final p1 = routePoints[nearestIndex];
    final p2 = routePoints[nearestIndex + 1];
    final ambSnap = LatLng(
      p1.latitude + bestT * (p2.latitude - p1.latitude),
      p1.longitude + bestT * (p2.longitude - p1.longitude),
    );

    final List<LatLng> alertSegment = [ambSnap];
    double accumulatedDistance = 0.0;

    // Remaining portion of current segment
    final currentSegRemaining = _distance.as(LengthUnit.Meter, ambSnap, p2);
    if (accumulatedDistance + currentSegRemaining >= alertDistanceMeters) {
      // Partial segment
      final fraction = (alertDistanceMeters - accumulatedDistance) / currentSegRemaining;
      final endLat = ambSnap.latitude + fraction * (p2.latitude - ambSnap.latitude);
      final endLon = ambSnap.longitude + fraction * (p2.longitude - ambSnap.longitude);
      alertSegment.add(LatLng(endLat, endLon));
      return alertSegment;
    }

    accumulatedDistance += currentSegRemaining;
    alertSegment.add(p2);

    // Walk subsequent route points forward
    for (int i = nearestIndex + 1; i < routePoints.length - 1; i++) {
      final segStart = routePoints[i];
      final segEnd = routePoints[i + 1];
      final segDist = _distance.as(LengthUnit.Meter, segStart, segEnd);

      if (accumulatedDistance + segDist >= alertDistanceMeters) {
        final fraction = (alertDistanceMeters - accumulatedDistance) / segDist;
        final endLat = segStart.latitude + fraction * (segEnd.latitude - segStart.latitude);
        final endLon = segStart.longitude + fraction * (segEnd.longitude - segStart.longitude);
        alertSegment.add(LatLng(endLat, endLon));
        return alertSegment;
      }

      accumulatedDistance += segDist;
      alertSegment.add(segEnd);
    }

    return alertSegment;
  }
}
