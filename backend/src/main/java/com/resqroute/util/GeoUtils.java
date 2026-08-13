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
     * Parse route data JSON string into a 2D array of [lon, lat] pairs.
     */
    public static double[][] parseRouteData(String routeDataJson) {
        if (routeDataJson == null || routeDataJson.isEmpty()) return new double[0][];

        // Simple JSON array parser for [[lon, lat], ...] format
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
