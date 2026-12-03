class SessionModel {
  final String id;
  final String deviceName;
  final String deviceOs;
  final String? ipAddress;
  final bool isRevoked;
  final bool isCurrent;
  final String lastActivityAt;

  SessionModel({
    required this.id,
    required this.deviceName,
    required this.deviceOs,
    this.ipAddress,
    required this.isRevoked,
    required this.isCurrent,
    required this.lastActivityAt,
  });

  factory SessionModel.fromJson(Map<String, dynamic> json) {
    return SessionModel(
      id: json['id'] as String,
      deviceName: json['device_name'] as String,
      deviceOs: json['device_os'] as String,
      ipAddress: json['ip_address'] as String?,
      isRevoked: json['is_revoked'] as bool? ?? false,
      isCurrent: json['is_current'] as bool? ?? false,
      lastActivityAt: json['last_activity_at'] as String? ?? '',
    );
  }
}
