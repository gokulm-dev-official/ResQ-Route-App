import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SecureStorageService {
  static const _storage = FlutterSecureStorage();

  static const String keyToken = 'jwt_token';
  static const String keyRole = 'user_role';
  static const String keyEmail = 'user_email';
  static const String keyVehicleNumber = 'vehicle_number';
  static const String keyUserId = 'user_id';
  static const String keyCustomHost = 'custom_host';

  static Future<void> saveSession({
    required String token,
    required String role,
    required String email,
    required String vehicleNumber,
    required int userId,
  }) async {
    await _storage.write(key: keyToken, value: token);
    await _storage.write(key: keyRole, value: role);
    await _storage.write(key: keyEmail, value: email);
    await _storage.write(key: keyVehicleNumber, value: vehicleNumber);
    await _storage.write(key: keyUserId, value: userId.toString());
  }

  static Future<String?> getToken() async {
    return await _storage.read(key: keyToken);
  }

  static Future<String?> getRole() async {
    return await _storage.read(key: keyRole);
  }

  static Future<String?> getEmail() async {
    return await _storage.read(key: keyEmail);
  }

  static Future<String?> getVehicleNumber() async {
    return await _storage.read(key: keyVehicleNumber);
  }

  static Future<int?> getUserId() async {
    String? idStr = await _storage.read(key: keyUserId);
    if (idStr != null) {
      return int.tryParse(idStr);
    }
    return null;
  }

  static Future<String?> getCustomHost() async {
    return await _storage.read(key: keyCustomHost);
  }

  static Future<void> saveCustomHost(String host) async {
    await _storage.write(key: keyCustomHost, value: host);
  }

  static Future<void> clearSession() async {
    await _storage.delete(key: keyToken);
    await _storage.delete(key: keyRole);
    await _storage.delete(key: keyEmail);
    await _storage.delete(key: keyVehicleNumber);
    await _storage.delete(key: keyUserId);
  }
}
