import 'package:flutter/foundation.dart';
import 'package:retinacare_mobile/data/models/patient_model.dart';
import 'package:retinacare_mobile/data/repositories/patient_repository.dart';

class PatientViewModel extends ChangeNotifier {
  final PatientRepository _repo;

  List<PatientModel> patients = [];
  PatientModel? selectedPatient;
  String searchQuery = '';
  String selectedFilter = 'All';
  bool isLoading = false;
  String? errorMessage;

  PatientViewModel(this._repo);

  Future<void> loadPatients({String? query, String? filter}) async {
    if (query != null) searchQuery = query;
    if (filter != null) selectedFilter = filter;
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      patients = await _repo.fetchPatients(query: searchQuery, diabetesType: selectedFilter);
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<PatientModel?> loadPatientDetail(String id) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      selectedPatient = await _repo.getPatient(id);
      return selectedPatient;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return null;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> createPatient(PatientModel patient) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final created = await _repo.createPatient(patient);
      patients.insert(0, created);
      return true;
    } catch (e) {
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> updatePatient(String id, Map<String, dynamic> updates) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final updated = await _repo.updatePatient(id, updates);
      selectedPatient = updated;
      final idx = patients.indexWhere((p) => p.id == id);
      if (idx != -1) patients[idx] = updated;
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
