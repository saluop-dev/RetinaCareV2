import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SecureStorageService {
  static const _kAccessToken = 'rc_access_token';
  static const _kRefreshToken = 'rc_refresh_token';
  static const _kPinHash = 'rc_pin_hash';
  static const _kBiometricEnabled = 'rc_biometric_enabled';
  static const _kOnboardingDone = 'rc_onboarding_done';
  static const _kLastActivityIso = 'rc_last_activity';

  final FlutterSecureStorage _storage = const FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
  );

  Future<void> saveTokens({required String accessToken, required String refreshToken}) async {
    await Future.wait([
      _storage.write(key: _kAccessToken, value: accessToken),
      _storage.write(key: _kRefreshToken, value: refreshToken),
    ]);
  }

  Future<String?> getAccessToken() => _storage.read(key: _kAccessToken);
  Future<String?> getRefreshToken() => _storage.read(key: _kRefreshToken);

  Future<void> clearTokens() async {
    await Future.wait([
      _storage.delete(key: _kAccessToken),
      _storage.delete(key: _kRefreshToken),
    ]);
  }

  Future<void> savePin(String pin) async {
    final digest = sha256.convert(utf8.encode(pin)).toString();
    await _storage.write(key: _kPinHash, value: digest);
  }

  Future<bool> hasPin() async => (await _storage.read(key: _kPinHash)) != null;

  Future<bool> verifyLocalPin(String pin) async {
    final stored = await _storage.read(key: _kPinHash);
    if (stored == null) return false;
    final digest = sha256.convert(utf8.encode(pin)).toString();
    return stored == digest;
  }

  Future<void> setBiometricEnabled(bool enabled) =>
      _storage.write(key: _kBiometricEnabled, value: enabled ? 'true' : 'false');

  Future<bool> isBiometricEnabled() async =>
      (await _storage.read(key: _kBiometricEnabled)) == 'true';

  Future<void> setOnboardingDone() => _storage.write(key: _kOnboardingDone, value: 'true');
  Future<bool> isOnboardingDone() async => (await _storage.read(key: _kOnboardingDone)) == 'true';

  Future<void> touchActivity() =>
      _storage.write(key: _kLastActivityIso, value: DateTime.now().toUtc().toIso8601String());

  Future<DateTime?> getLastActivity() async {
    final raw = await _storage.read(key: _kLastActivityIso);
    return raw == null ? null : DateTime.tryParse(raw);
  }

  Future<void> clearSessionAndSecurity() async {
    await Future.wait([
      clearTokens(),
      _storage.delete(key: _kPinHash),
      _storage.delete(key: _kBiometricEnabled),
      _storage.delete(key: _kLastActivityIso),
    ]);
  }
}
