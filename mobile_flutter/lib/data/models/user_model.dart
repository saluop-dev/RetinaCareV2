class UserModel {
  final String id;
  final String fullName;
  final String email;
  final String? phoneNumber;
  final String medicalLicenseId;
  final String clinicName;
  final String role;
  final List<String> permissions;
  final bool isVerified;
  final bool hasPin;
  final bool biometricEnabled;

  UserModel({
    required this.id,
    required this.fullName,
    required this.email,
    this.phoneNumber,
    required this.medicalLicenseId,
    required this.clinicName,
    required this.role,
    required this.permissions,
    required this.isVerified,
    required this.hasPin,
    required this.biometricEnabled,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as String,
      fullName: json['full_name'] as String,
      email: json['email'] as String,
      phoneNumber: json['phone_number'] as String?,
      medicalLicenseId: json['medical_license_id'] as String,
      clinicName: json['clinic_name'] as String? ?? 'RetinaCare Clinic',
      role: json['role'] as String? ?? 'clinician',
      permissions: List<String>.from(json['permissions'] ?? const []),
      isVerified: json['is_verified'] as bool? ?? false,
      hasPin: json['has_pin'] as bool? ?? false,
      biometricEnabled: json['biometric_enabled'] as bool? ?? false,
    );
  }
}
