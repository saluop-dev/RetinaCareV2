import 'package:flutter_test/flutter_test.dart';
import 'package:retinacare_mobile/core/security/inactivity_monitor.dart';
import 'package:retinacare_mobile/data/models/patient_model.dart';

void main() {
  test('PatientModel parses and serializes diabetes history fields', () {
    final json = {
      'id': 'p-1',
      'patient_code': 'RC-2026-0101',
      'full_name': 'Margaret Holloway',
      'age': 64,
      'sex': 'Female',
      'diabetes_type': 'Type 2',
      'diabetes_duration_years': 16.0,
      'hba1c_percentage': 8.1,
      'updated_at': '2026-12-03T12:00:00Z',
    };
    final patient = PatientModel.fromJson(json);
    expect(patient.patientCode, 'RC-2026-0101');
    expect(patient.age, 64);
    expect(patient.diabetesDurationYears, 16.0);
    expect(patient.toPayload()['diabetes_type'], 'Type 2');
  });

  test('InactivityMonitor triggers timeout callback after elapsed period', () async {
    var timedOut = false;
    final monitor = InactivityMonitor(
      timeout: const Duration(milliseconds: 50),
      onTimeout: () => timedOut = true,
    );
    monitor.start();
    await Future.delayed(const Duration(milliseconds: 90));
    expect(timedOut, isTrue);
    monitor.stop();
  });
}
