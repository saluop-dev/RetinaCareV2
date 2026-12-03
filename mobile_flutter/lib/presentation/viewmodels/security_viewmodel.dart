import 'package:flutter/foundation.dart';
import 'package:retinacare_mobile/core/security/biometric_service.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';
import 'package:retinacare_mobile/data/repositories/auth_repository.dart';

class SecurityViewModel extends ChangeNotifier {
  final AuthRepository _repo;
  final SecureStorageService _storage;
  final BiometricService _biometric;

  bool isLocked = false;
  bool isBiometricAvailable = false;
  bool isBiometricEnabled = false;
  bool hasPinConfigured = false;
  bool isLoading = false;
  String? errorMessage;

  SecurityViewModel(this._repo, this._storage, this._biometric);

  Future<void> loadLockPreferences() async {
    isBiometricAvailable = await _biometric.isBiometricAvailable();
    isBiometricEnabled = await _storage.isBiometricEnabled();
    hasPinConfigured = await _storage.hasPin();
    notifyListeners();
  }

  Future<bool> saveSecuritySetup({required String pin, required bool enableBiometrics}) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await _repo.setupSecurity(pin: pin, biometricEnabled: enableBiometrics);
      await _storage.savePin(pin);
      await _storage.setBiometricEnabled(enableBiometrics);
      hasPinConfigured = true;
      isBiometricEnabled = enableBiometrics;
      isLocked = false;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> unlockWithPin(String pin) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final localMatch = await _storage.verifyLocalPin(pin);
      if (!localMatch) {
        errorMessage = 'Incorrect 4-digit PIN.';
        return false;
      }
      await _repo.verifyPin(pin);
      isLocked = false;
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> unlockWithBiometrics() async {
    errorMessage = null;
    final ok = await _biometric.authenticateWithBiometrics();
    if (ok) {
      isLocked = false;
      notifyListeners();
    } else {
      errorMessage = 'Biometric authentication failed. Enter your 4-digit PIN.';
      notifyListeners();
    }
    return ok;
  }

  void lockApp() {
    if (hasPinConfigured || isBiometricEnabled) {
      isLocked = true;
      notifyListeners();
    }
  }
}
