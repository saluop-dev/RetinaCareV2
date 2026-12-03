import 'package:dio/dio.dart';
import 'package:retinacare_mobile/core/constants/api_constants.dart';
import 'package:retinacare_mobile/core/network/dio_client.dart';
import 'package:retinacare_mobile/data/models/session_model.dart';
import 'package:retinacare_mobile/data/models/user_model.dart';

class AuthRepository {
  final DioClient _client;
  AuthRepository(this._client);

  String _extractError(DioException e) {
    final data = e.response?.data;
    if (data is Map && data['error'] != null) return data['error'].toString();
    return e.message ?? 'Network error occurred.';
  }

  Future<Map<String, dynamic>> register(Map<String, dynamic> payload) async {
    try {
      final res = await _client.dio.post(ApiConstants.register, data: payload);
      return Map<String, dynamic>.from(res.data);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<UserModel> verifyOtp({required String email, required String code}) async {
    try {
      final res = await _client.dio.post(ApiConstants.verifyOtp, data: {'email': email, 'code': code});
      return UserModel.fromJson(res.data['user']);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<Map<String, dynamic>> resendOtp({required String email, required String channel, String purpose = 'account_activation'}) async {
    try {
      final res = await _client.dio.post(ApiConstants.resendOtp, data: {'email': email, 'channel': channel, 'purpose': purpose});
      return Map<String, dynamic>.from(res.data);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<Map<String, dynamic>> login({required String email, required String password}) async {
    try {
      final res = await _client.dio.post(ApiConstants.login, data: {'email': email, 'password': password});
      return Map<String, dynamic>.from(res.data);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<UserModel> setupSecurity({String? pin, required bool biometricEnabled}) async {
    try {
      final res = await _client.dio.post(ApiConstants.securitySetup, data: {
        if (pin != null && pin.isNotEmpty) 'pin': pin,
        'biometric_enabled': biometricEnabled,
      });
      return UserModel.fromJson(res.data['user']);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<bool> verifyPin(String pin) async {
    try {
      final res = await _client.dio.post(ApiConstants.verifyPin, data: {'pin': pin});
      return res.data['verified'] == true;
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<void> changePassword({required String currentPassword, required String newPassword}) async {
    try {
      await _client.dio.post(ApiConstants.changePassword, data: {
        'current_password': currentPassword,
        'new_password': newPassword,
      });
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<Map<String, dynamic>> forgotPassword({required String email, required String channel}) async {
    try {
      final res = await _client.dio.post(ApiConstants.forgotPassword, data: {'email': email, 'channel': channel});
      return Map<String, dynamic>.from(res.data);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<void> resetPassword({required String email, required String code, required String newPassword}) async {
    try {
      await _client.dio.post(ApiConstants.resetPassword, data: {
        'email': email,
        'code': code,
        'new_password': newPassword,
      });
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<void> logout() async {
    try {
      await _client.dio.post(ApiConstants.logout);
    } catch (_) {}
  }

  Future<int> logoutAllDevices() async {
    try {
      final res = await _client.dio.post(ApiConstants.logoutAll);
      return (res.data['revoked_sessions'] as num?)?.toInt() ?? 0;
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<List<SessionModel>> fetchSessions() async {
    try {
      final res = await _client.dio.get(ApiConstants.sessions);
      final list = List<Map<String, dynamic>>.from(res.data['sessions'] ?? const []);
      return list.map(SessionModel.fromJson).toList();
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }
}
