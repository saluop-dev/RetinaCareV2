import 'package:dio/dio.dart';
import 'package:retinacare_mobile/core/constants/api_constants.dart';
import 'package:retinacare_mobile/core/network/dio_client.dart';
import 'package:retinacare_mobile/data/models/patient_model.dart';

class PatientRepository {
  final DioClient _client;
  PatientRepository(this._client);

  String _extractError(DioException e) {
    final data = e.response?.data;
    if (data is Map && data['error'] != null) return data['error'].toString();
    return e.message ?? 'Unable to communicate with patient service.';
  }

  Future<List<PatientModel>> fetchPatients({String query = '', String diabetesType = 'All'}) async {
    try {
      final res = await _client.dio.get(
        ApiConstants.patients,
        queryParameters: {'q': query, 'diabetes_type': diabetesType},
      );
      final list = List<Map<String, dynamic>>.from(res.data['patients'] ?? const []);
      return list.map(PatientModel.fromJson).toList();
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<PatientModel> getPatient(String id) async {
    try {
      final res = await _client.dio.get('${ApiConstants.patients}/$id');
      return PatientModel.fromJson(res.data['patient']);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<PatientModel> createPatient(PatientModel patient) async {
    try {
      final res = await _client.dio.post(ApiConstants.patients, data: patient.toPayload());
      return PatientModel.fromJson(res.data['patient']);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }

  Future<PatientModel> updatePatient(String id, Map<String, dynamic> updates) async {
    try {
      final res = await _client.dio.put('${ApiConstants.patients}/$id', data: updates);
      return PatientModel.fromJson(res.data['patient']);
    } on DioException catch (e) {
      throw Exception(_extractError(e));
    }
  }
}
