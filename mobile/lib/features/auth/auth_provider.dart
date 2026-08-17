import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../services/api_service.dart';
import '../../services/secure_storage_service.dart';

enum AuthStatus { initial, loading, authenticated, unauthenticated, error }

class AuthState {
  final AuthStatus status;
  final String? email;
  final String? role; // "AMBULANCE" or "VEHICLE"
  final String? vehicleNumber;
  final int? userId;
  final String? errorMessage;

  AuthState({
    required this.status,
    this.email,
    this.role,
    this.vehicleNumber,
    this.userId,
    this.errorMessage,
  });

  factory AuthState.initial() => AuthState(status: AuthStatus.initial);

  AuthState copyWith({
    AuthStatus? status,
    String? email,
    String? role,
    String? vehicleNumber,
    int? userId,
    String? errorMessage,
  }) {
    return AuthState(
      status: status ?? this.status,
      email: email ?? this.email,
      role: role ?? this.role,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      userId: userId ?? this.userId,
      errorMessage: errorMessage,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final ApiService _apiService = ApiService();

  AuthNotifier() : super(AuthState.initial());

  /// Check stored JWT token and restore session during splash screen
  Future<bool> checkAuthSession() async {
    state = state.copyWith(status: AuthStatus.loading);
    try {
      final token = await SecureStorageService.getToken();
      final role = await SecureStorageService.getRole();
      final email = await SecureStorageService.getEmail();
      final vehicleNumber = await SecureStorageService.getVehicleNumber();
      final userId = await SecureStorageService.getUserId();

      if (token != null && token.isNotEmpty && role != null) {
        state = state.copyWith(
          status: AuthStatus.authenticated,
          email: email,
          role: role,
          vehicleNumber: vehicleNumber,
          userId: userId,
        );
        return true;
      }
    } catch (_) {}

    state = state.copyWith(status: AuthStatus.unauthenticated);
    return false;
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(status: AuthStatus.loading, errorMessage: null);
    try {
      final data = await _apiService.login(email, password);

      final token = data['token'] as String;
      final role = data['role'] as String;
      final userEmail = data['email'] as String;
      final vehicleNum = data['vehicleNumber'] as String;
      final userId = (data['id'] as num).toInt();

      await SecureStorageService.saveSession(
        token: token,
        role: role,
        email: userEmail,
        vehicleNumber: vehicleNum,
        userId: userId,
      );

      state = state.copyWith(
        status: AuthStatus.authenticated,
        email: userEmail,
        role: role,
        vehicleNumber: vehicleNum,
        userId: userId,
      );
      return true;
    } catch (e) {
      String msg = 'Login failed. Please check your credentials.';
      if (e.toString().contains('401') || e.toString().contains('Bad credentials')) {
        msg = 'Invalid email or password.';
      }
      state = state.copyWith(
        status: AuthStatus.error,
        errorMessage: msg,
      );
      return false;
    }
  }

  Future<bool> register({
    required String name,
    required String email,
    required String password,
    required String confirmPassword,
    required String vehicleNumber,
    required String phone,
    required String role,
  }) async {
    state = state.copyWith(status: AuthStatus.loading, errorMessage: null);
    try {
      final data = await _apiService.register(
        name: name,
        email: email,
        password: password,
        confirmPassword: confirmPassword,
        vehicleNumber: vehicleNumber,
        phone: phone,
        role: role,
      );

      final token = data['token'] as String;
      final userRole = data['role'] as String;
      final userEmail = data['email'] as String;
      final vehicleNum = data['vehicleNumber'] as String;
      final userId = (data['id'] as num).toInt();

      await SecureStorageService.saveSession(
        token: token,
        role: userRole,
        email: userEmail,
        vehicleNumber: vehicleNum,
        userId: userId,
      );

      state = state.copyWith(
        status: AuthStatus.authenticated,
        email: userEmail,
        role: userRole,
        vehicleNumber: vehicleNum,
        userId: userId,
      );
      return true;
    } catch (e) {
      String msg = 'Registration failed: ${e.toString()}';
      state = state.copyWith(
        status: AuthStatus.error,
        errorMessage: msg,
      );
      return false;
    }
  }

  Future<void> logout() async {
    await SecureStorageService.clearSession();
    state = AuthState(status: AuthStatus.unauthenticated);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier();
});
