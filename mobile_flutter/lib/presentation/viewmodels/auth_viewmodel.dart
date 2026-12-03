import 'package:flutter/foundation.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';
import 'package:retinacare_mobile/data/models/session_model.dart';
import 'package:retinacare_mobile/data/models/user_model.dart';
import 'package:retinacare_mobile/data/repositories/auth_repository.dart';

class AuthViewModel extends ChangeNotifier {
  final AuthRepository _repo;
  final SecureStorageService _storage;

  UserModel? currentUser;
  List<SessionModel> activeSessions = [];
  bool isLoading = false;
  String? errorMessage;
  String? pendingVerificationEmail;
  String? mockOtpPreview;

  AuthViewModel(this._repo, this._storage);

  void clearError() {
    errorMessage = null;
    notifyListeners();
  }

  Future<bool> register({
    required String fullName,
    required String email,
    required String phoneNumber,
    required String medicalLicenseId,
    required String clinicName,
    required String role,
    required String otpChannel,
    required String password,
  }) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await _repo.register({
        'full_name': fullName,
        'email': email,
        'phone_number': phoneNumber,
        'medical_license_id': medicalLicenseId,
        'clinic_name': clinicName,
        'role': role,
        'otp_channel': otpChannel,
        'password': password,
      });
      pendingVerificationEmail = email;
      mockOtpPreview = (res['otp']?['preview_code'] ?? res['otp']?['mock_preview_code']) as String?;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> verifyOtp({required String email, required String code}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      currentUser = await _repo.verifyOtp(email: email, code: code);
      pendingVerificationEmail = null;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> resendOtp({required String email, required String channel, String purpose = 'account_activation'}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await _repo.resendOtp(email: email, channel: channel, purpose: purpose);
      mockOtpPreview = (res['otp']?['preview_code'] ?? res['otp']?['mock_preview_code']) as String?;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> login({required String email, required String password}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await _repo.login(email: email, password: password);
      await _storage.saveTokens(
        accessToken: res['access_token'] as String,
        refreshToken: res['refresh_token'] as String,
      );
      await _storage.touchActivity();
      currentUser = UserModel.fromJson(res['user']);
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> changePassword({required String currentPassword, required String newPassword}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await _repo.changePassword(currentPassword: currentPassword, newPassword: newPassword);
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> requestPasswordReset({required String email, required String channel}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final res = await _repo.forgotPassword(email: email, channel: channel);
      pendingVerificationEmail = email;
      mockOtpPreview = (res['otp']?['preview_code'] ?? res['otp']?['mock_preview_code']) as String?;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> completePasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await _repo.resetPassword(email: email, code: code, newPassword: newPassword);
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadSessions() async {
    try {
      activeSessions = await _repo.fetchSessions();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> logoutCurrentDevice() async {
    await _repo.logout();
    await _storage.clearSessionAndSecurity();
    currentUser = null;
    activeSessions = [];
    notifyListeners();
  }

  Future<bool> logoutAllDevices() async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await _repo.logoutAllDevices();
      await _storage.clearSessionAndSecurity();
      currentUser = null;
      activeSessions = [];
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }
}
