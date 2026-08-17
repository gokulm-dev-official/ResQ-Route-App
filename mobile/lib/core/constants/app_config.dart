class AppConfig {
  static String apiBaseUrl = 'http://172.20.180.49:8080';
  static String wsBaseUrl = 'ws://172.20.180.49:8080/ws-resqroute';

  // OpenRouteService public demo key (or fallback key)
  static String orsApiKey = '5b3ce3597851110001cf62489c9d0ee8c46045eeaa2d8612140bbbfd';

  // Geocoding and Routing URLs
  static const String orsGeocodeUrl = 'https://api.openrouteservice.org/geocode/search';
  static const String orsDirectionsUrl = 'https://api.openrouteservice.org/v2/directions/driving-car';

  static void setBaseHost(String host) {
    if (!host.startsWith('http://') && !host.startsWith('https://')) {
      host = 'http://$host';
    }
    // Remove trailing slash
    if (host.endsWith('/')) {
      host = host.substring(0, host.length - 1);
    }
    apiBaseUrl = host;
    String wsHost = host.replaceAll('http://', 'ws://').replaceAll('https://', 'wss://');
    wsBaseUrl = '$wsHost/ws-resqroute';
  }
}
