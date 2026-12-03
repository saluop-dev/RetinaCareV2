class PatientModel {
  final String id;
  final String patientCode;
  final String fullName;
  final int age;
  final String sex;
  final String? phoneNumber;
  final String diabetesType;
  final double diabetesDurationYears;
  final double? hba1cPercentage;
  final String? treatmentRegimen;
  final String? clinicalNotes;
  final String updatedAt;

  PatientModel({
    required this.id,
    required this.patientCode,
    required this.fullName,
    required this.age,
    required this.sex,
    this.phoneNumber,
    required this.diabetesType,
    required this.diabetesDurationYears,
    this.hba1cPercentage,
    this.treatmentRegimen,
    this.clinicalNotes,
    required this.updatedAt,
  });

  factory PatientModel.fromJson(Map<String, dynamic> json) {
    return PatientModel(
      id: json['id'] as String,
      patientCode: json['patient_code'] as String,
      fullName: json['full_name'] as String,
      age: (json['age'] as num).toInt(),
      sex: json['sex'] as String,
      phoneNumber: json['phone_number'] as String?,
      diabetesType: json['diabetes_type'] as String,
      diabetesDurationYears: (json['diabetes_duration_years'] as num).toDouble(),
      hba1cPercentage: json['hba1c_percentage'] != null ? (json['hba1c_percentage'] as num).toDouble() : null,
      treatmentRegimen: json['treatment_regimen'] as String?,
      clinicalNotes: json['clinical_notes'] as String?,
      updatedAt: json['updated_at'] as String? ?? '',
    );
  }

  Map<String, dynamic> toPayload() => {
        'patient_code': patientCode,
        'full_name': fullName,
        'age': age,
        'sex': sex,
        'phone_number': phoneNumber,
        'diabetes_type': diabetesType,
        'diabetes_duration_years': diabetesDurationYears,
        'hba1c_percentage': hba1cPercentage,
        'treatment_regimen': treatmentRegimen,
        'clinical_notes': clinicalNotes,
      };
}
