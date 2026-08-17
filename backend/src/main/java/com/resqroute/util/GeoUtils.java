package com.resqroute.util;

/**
 * Geographic utility methods for the danger alert algorithm.
 *
 * Core operations:
 * - Haversine distance between two GPS points
 * - Bearing calculation between two points
 * - Checking if a vehicle is "ahead" on the route
 * - Finding the nearest point on a polyline
 */
public class GeoUtils {

    private static final double EARTH_RADIUS_METERS = 6_371_000;

    /**
     * Haversine distance between two GPS coordinates.
     * @return distance in meters
     */
    public static double haversineDistance(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_METERS * c;
    }

    /**
     * Calculate the initial bearing from point 1 to point 2.
     * @return bearing in degrees (0-360, where 0 = North)
     */
    public static double calculateBearing(double lat1, double lon1, double lat2, double lon2) {
        double dLon = Math.toRadians(lon2 - lon1);
        double y = Math.sin(dLon) * Math.cos(Math.toRadians(lat2));
        double x = Math.cos(Math.toRadians(lat1)) * Math.sin(Math.toRadians(lat2))
                - Math.sin(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.cos(dLon);
        double bearing = Math.toDegrees(Math.atan2(y, x));
        return (bearing + 360) % 360;
    }

    /**
     * Find the index of the nearest point on a polyline to a given position.
     *
     * @param lat target latitude
     * @param lon target longitude
     * @param routeCoords route as array of [lon, lat] pairs (ORS format)
     * @return index of nearest point in the route array
     */
    public static int findNearestPointIndex(double lat, double lon, double[][] routeCoords) {
        int nearestIndex = 0;
        double nearestDistance = Double.MAX_VALUE;

        for (int i = 0; i < routeCoords.length; i++) {
            double routeLat = routeCoords[i][1]; // ORS: [lon, lat]
            double routeLon = routeCoords[i][0];
            double dist = haversineDistance(lat, lon, routeLat, routeLon);
            if (dist < nearestDistance) {
                nearestDistance = dist;
                nearestIndex = i;
            }
        }
        return nearestIndex;
    }

    /**
     * Determine the forward bearing of the ambulance along its route.
     * Uses the nearest route point and the next point to determine direction.
     *
     * @param nearestIndex index of the nearest route point to the ambulance
     * @param routeCoords route as array of [lon, lat] pairs
     * @return forward bearing in degrees
     */
    public static double getForwardBearing(int nearestIndex, double[][] routeCoords) {
        // Use the next point (or the last two if at end)
        int fromIndex = nearestIndex;
        int toIndex = Math.min(nearestIndex + 1, routeCoords.length - 1);

        if (fromIndex == toIndex && fromIndex > 0) {
            fromIndex = nearestIndex - 1;
        }

        return calculateBearing(
                routeCoords[fromIndex][1], routeCoords[fromIndex][0],
                routeCoords[toIndex][1], routeCoords[toIndex][0]
        );
    }

    /**
     * Check if a vehicle is "ahead" of the ambulance on the route.
     *
     * Steps:
     * 1. Find the ambulance's nearest point on the route
     * 2. Get the forward bearing from that point
     * 3. Calculate bearing from ambulance to vehicle
     * 4. Check if the vehicle bearing is within a tolerance of the forward bearing
     * 5. Find the vehicle's nearest point on the route
     * 6. Verify the vehicle's route index is ahead (greater) than the ambulance's
     *
     * @param ambulanceLat ambulance latitude
     * @param ambulanceLon ambulance longitude
     * @param vehicleLat vehicle latitude
     * @param vehicleLon vehicle longitude
     * @param routeCoords route as array of [lon, lat] pairs
     * @param toleranceDegrees angular tolerance for "ahead" direction (default ~90°)
     * @return true if the vehicle is ahead on the route
     */
    public static boolean isVehicleAhead(
            double ambulanceLat, double ambulanceLon,
            double vehicleLat, double vehicleLon,
            double[][] routeCoords, double toleranceDegrees) {

        if (routeCoords == null || routeCoords.length < 2) return false;

        // Step 1: Find ambulance's nearest point on route
        int ambNearestIdx = findNearestPointIndex(ambulanceLat, ambulanceLon, routeCoords);

        // Step 2: Get forward bearing along route
        double forwardBearing = getForwardBearing(ambNearestIdx, routeCoords);

        // Step 3: Bearing from ambulance to vehicle
        double bearingToVehicle = calculateBearing(ambulanceLat, ambulanceLon, vehicleLat, vehicleLon);

        // Step 4: Check angular difference
        double angleDiff = Math.abs(forwardBearing - bearingToVehicle);
        if (angleDiff > 180) angleDiff = 360 - angleDiff;

        if (angleDiff > toleranceDegrees) {
            return false; // Vehicle is not in the forward direction
        }

        // Step 5: Find vehicle's nearest point on route
        int vehNearestIdx = findNearestPointIndex(vehicleLat, vehicleLon, routeCoords);

        // Step 6: Vehicle must be further along the route than the ambulance
        // Also check that the vehicle is reasonably close to the route (within ~200m)
        double vehDistToRoute = haversineDistance(
                vehicleLat, vehicleLon,
                routeCoords[vehNearestIdx][1], routeCoords[vehNearestIdx][0]
        );

        return vehNearestIdx > ambNearestIdx && vehDistToRoute < 200;
    }

    /**
     * Overloaded isVehicleAhead including divided-road opposite-carriageway check.
     * If vehicleHeading (vehicle's actual movement bearing) is available, verifies that
     * the vehicle is moving in the same general direction as the ambulance forward bearing,
     * and NOT in the opposite direction (~180° difference) on an opposing carriageway.
     *
     * @param ambulanceLat ambulance latitude
     * @param ambulanceLon ambulance longitude
     * @param vehicleLat vehicle latitude
     * @param vehicleLon vehicle longitude
     * @param vehicleHeading vehicle's current travel bearing (0-360), null if unknown
     * @param routeCoords route coordinates
     * @param toleranceDegrees angular tolerance for "ahead" direction (default ~90°)
     * @return true if vehicle is ahead and traveling in the same direction
     */
    public static boolean isVehicleAhead(
            double ambulanceLat, double ambulanceLon,
            double vehicleLat, double vehicleLon,
            Double vehicleHeading,
            double[][] routeCoords, double toleranceDegrees) {

        if (routeCoords == null || routeCoords.length < 2) return false;

        // 1. Basic ahead check on polyline
        boolean basicAhead = isVehicleAhead(
                ambulanceLat, ambulanceLon, vehicleLat, vehicleLon, routeCoords, toleranceDegrees);

        if (!basicAhead) return false;

        // 2. Divided-road opposite-carriageway check if vehicle heading is known
        if (vehicleHeading != null) {
            int ambNearestIdx = findNearestPointIndex(ambulanceLat, ambulanceLon, routeCoords);
            double forwardBearing = getForwardBearing(ambNearestIdx, routeCoords);

            double headingDiff = Math.abs(forwardBearing - vehicleHeading);
            if (headingDiff > 180) headingDiff = 360 - headingDiff;

            // If heading difference > 120°, vehicle is on opposite carriageway or moving opposite direction
            if (headingDiff > 120.0) {
                return false;
            }
        }

        return true;
    }

    /**
     * Data structure representing a point snapped onto a route polyline.
     */
    public static class SnappedPoint {
        public final int segmentIndex;
        public final double t; // fraction along segment [0, 1]
        public final double lat;
        public final double lon;
        public final double lateralDistanceMeters;

        public SnappedPoint(int segmentIndex, double t, double lat, double lon, double lateralDistanceMeters) {
            this.segmentIndex = segmentIndex;
            this.t = t;
            this.lat = lat;
            this.lon = lon;
            this.lateralDistanceMeters = lateralDistanceMeters;
        }
    }

    /**
     * Snap a GPS coordinate to the closest point on a route polyline.
     * Finds the nearest line segment and perpendicular projection.
     */
    public static SnappedPoint snapToRoute(double lat, double lon, double[][] routeCoords) {
        if (routeCoords == null || routeCoords.length < 2) {
            return new SnappedPoint(0, 0.0, lat, lon, 0.0);
        }

        int bestSegment = 0;
        double bestT = 0.0;
        double bestSnapLat = routeCoords[0][1];
        double bestSnapLon = routeCoords[0][0];
        double minDistance = Double.MAX_VALUE;

        for (int i = 0; i < routeCoords.length - 1; i++) {
            double p1Lat = routeCoords[i][1];
            double p1Lon = routeCoords[i][0];
            double p2Lat = routeCoords[i + 1][1];
            double p2Lon = routeCoords[i + 1][0];

            double segVectorX = p2Lon - p1Lon;
            double segVectorY = p2Lat - p1Lat;
            double segLenSq = segVectorX * segVectorX + segVectorY * segVectorY;

            double t = 0.0;
            if (segLenSq > 1e-12) {
                t = ((lon - p1Lon) * segVectorX + (lat - p1Lat) * segVectorY) / segLenSq;
                t = Math.max(0.0, Math.min(1.0, t));
            }

            double snapLon = p1Lon + t * segVectorX;
            double snapLat = p1Lat + t * segVectorY;
            double dist = haversineDistance(lat, lon, snapLat, snapLon);

            if (dist < minDistance) {
                minDistance = dist;
                bestSegment = i;
                bestT = t;
                bestSnapLat = snapLat;
                bestSnapLon = snapLon;
            }
        }

        return new SnappedPoint(bestSegment, bestT, bestSnapLat, bestSnapLon, minDistance);
    }

    /**
     * Compute cumulative distance along the route polyline from ambulance snapped point forward to vehicle snapped point.
     *
     * @param ambLat ambulance latitude
     * @param ambLon ambulance longitude
     * @param vehLat vehicle latitude
     * @param vehLon vehicle longitude
     * @param routeCoords route coordinates [[lon, lat], ...]
     * @param maxLateralMeters maximum lateral distance from route for vehicle snapping (e.g. 50m)
     * @return cumulative distance along route in meters, or -1.0 if vehicle is not on route or is behind ambulance
     */
    public static double calculateAlongRouteDistance(
            double ambLat, double ambLon,
            double vehLat, double vehLon,
            double[][] routeCoords,
            double maxLateralMeters) {

        if (routeCoords == null || routeCoords.length < 2) return -1.0;

        SnappedPoint ambSnap = snapToRoute(ambLat, ambLon, routeCoords);
        SnappedPoint vehSnap = snapToRoute(vehLat, vehLon, routeCoords);

        // 1. Verify vehicle is snapped onto the SAME route within lateral tolerance
        if (vehSnap.lateralDistanceMeters > maxLateralMeters) {
            return -1.0; // Vehicle is on a different road / not snapped to route
        }

        // 2. Verify vehicle is AHEAD of ambulance on route
        if (vehSnap.segmentIndex < ambSnap.segmentIndex) {
            return -1.0; // Vehicle is on an earlier route segment (behind)
        }
        if (vehSnap.segmentIndex == ambSnap.segmentIndex && vehSnap.t <= ambSnap.t) {
            return -1.0; // Vehicle is behind on the same segment
        }

        // 3. Compute cumulative distance along polyline segments
        double totalDistance = 0.0;

        if (ambSnap.segmentIndex == vehSnap.segmentIndex) {
            // Both points on same segment
            double p1Lat = routeCoords[ambSnap.segmentIndex][1];
            double p1Lon = routeCoords[ambSnap.segmentIndex][0];
            double p2Lat = routeCoords[ambSnap.segmentIndex + 1][1];
            double p2Lon = routeCoords[ambSnap.segmentIndex + 1][0];
            double segLength = haversineDistance(p1Lat, p1Lon, p2Lat, p2Lon);
            totalDistance = (vehSnap.t - ambSnap.t) * segLength;
        } else {
            // Ambulance segment remaining distance
            double ambP1Lat = routeCoords[ambSnap.segmentIndex][1];
            double ambP1Lon = routeCoords[ambSnap.segmentIndex][0];
            double ambP2Lat = routeCoords[ambSnap.segmentIndex + 1][1];
            double ambP2Lon = routeCoords[ambSnap.segmentIndex + 1][0];
            double ambSegLen = haversineDistance(ambP1Lat, ambP1Lon, ambP2Lat, ambP2Lon);
            totalDistance += (1.0 - ambSnap.t) * ambSegLen;

            // Full intermediate segments
            for (int i = ambSnap.segmentIndex + 1; i < vehSnap.segmentIndex; i++) {
                totalDistance += haversineDistance(
                        routeCoords[i][1], routeCoords[i][0],
                        routeCoords[i + 1][1], routeCoords[i + 1][0]
                );
            }

            // Vehicle segment partial distance
            double vehP1Lat = routeCoords[vehSnap.segmentIndex][1];
            double vehP1Lon = routeCoords[vehSnap.segmentIndex][0];
            double vehP2Lat = routeCoords[vehSnap.segmentIndex + 1][1];
            double vehP2Lon = routeCoords[vehSnap.segmentIndex + 1][0];
            double vehSegLen = haversineDistance(vehP1Lat, vehP1Lon, vehP2Lat, vehP2Lon);
            totalDistance += vehSnap.t * vehSegLen;
        }

        return totalDistance;
    }

    /**
     * Parse route data JSON string into a 2D array of [lon, lat] pairs.
     */
    public static double[][] parseRouteData(String routeDataJson) {
        if (routeDataJson == null || routeDataJson.isEmpty()) return new double[0][];

        routeDataJson = routeDataJson.trim();
        if (!routeDataJson.startsWith("[[")) return new double[0][];

        String[] pairs = routeDataJson
                .replace("[[", "")
                .replace("]]", "")
                .split("],\\s*\\[");

        double[][] coords = new double[pairs.length][2];
        for (int i = 0; i < pairs.length; i++) {
            String[] parts = pairs[i].split(",");
            coords[i][0] = Double.parseDouble(parts[0].trim()); // lon
            coords[i][1] = Double.parseDouble(parts[1].trim()); // lat
        }
        return coords;
    }
}
