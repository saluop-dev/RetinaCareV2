import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/data/models/patient_model.dart';
import 'package:retinacare_mobile/presentation/viewmodels/patient_viewmodel.dart';

class AddPatientScreen extends StatefulWidget {
  const AddPatientScreen({super.key});

  @override
  State<AddPatientScreen> createState() => _AddPatientScreenState();
}

class _AddPatientScreenState extends State<AddPatientScreen> {
  final _formKey = GlobalKey<FormState>();
  final _codeCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _ageCtrl = TextEditingController();
  final _durationCtrl = TextEditingController();
  final _hba1cCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _regimenCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String _sex = 'Male';
  String _diabetesType = 'Type 2';

  @override
  void dispose() {
    _codeCtrl.dispose();
    _nameCtrl.dispose();
    _ageCtrl.dispose();
    _durationCtrl.dispose();
    _hba1cCtrl.dispose();
    _phoneCtrl.dispose();
    _regimenCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final vm = context.read<PatientViewModel>();
    final patient = PatientModel(
      id: '',
      patientCode: _codeCtrl.text.trim().toUpperCase(),
      fullName: _nameCtrl.text.trim(),
      age: int.parse(_ageCtrl.text.trim()),
      sex: _sex,
      phoneNumber: _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
      diabetesType: _diabetesType,
      diabetesDurationYears: double.parse(_durationCtrl.text.trim()),
      hba1cPercentage: _hba1cCtrl.text.trim().isEmpty ? null : double.parse(_hba1cCtrl.text.trim()),
      treatmentRegimen: _regimenCtrl.text.trim().isEmpty ? null : _regimenCtrl.text.trim(),
      clinicalNotes: _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
      updatedAt: '',
    );
    final ok = await vm.createPatient(patient);
    if (!mounted) return;
    if (ok) {
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<PatientViewModel>();
    return Scaffold(
      appBar: AppBar(title: const Text('Add Patient Profile')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (vm.errorMessage != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(vm.errorMessage!, style: const TextStyle(color: RetinaCareTheme.dangerRed)),
                  ),
                TextFormField(
                  controller: _codeCtrl,
                  decoration: const InputDecoration(labelText: 'Patient ID', hintText: 'RC-2026-0415'),
                  validator: (v) => (v == null || v.trim().isEmpty) ? 'Patient ID is required' : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _nameCtrl,
                  decoration: const InputDecoration(labelText: 'Patient Full Name'),
                  validator: (v) => (v == null || v.trim().length < 2) ? 'Full name is required' : null,
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _ageCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Age (yrs)'),
                        validator: (v) {
                          final age = int.tryParse(v ?? '');
                          return (age == null || age < 1 || age > 125) ? 'Valid age required' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        value: _sex,
                        decoration: const InputDecoration(labelText: 'Sex'),
                        items: const [
                          DropdownMenuItem(value: 'Male', child: Text('Male')),
                          DropdownMenuItem(value: 'Female', child: Text('Female')),
                          DropdownMenuItem(value: 'Other', child: Text('Other')),
                        ],
                        onChanged: (v) => setState(() => _sex = v ?? 'Male'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: _diabetesType,
                  decoration: const InputDecoration(labelText: 'Diabetes History Type'),
                  items: const [
                    DropdownMenuItem(value: 'Type 1', child: Text('Type 1')),
                    DropdownMenuItem(value: 'Type 2', child: Text('Type 2')),
                    DropdownMenuItem(value: 'Gestational', child: Text('Gestational')),
                    DropdownMenuItem(value: 'Prediabetes', child: Text('Prediabetes')),
                  ],
                  onChanged: (v) => setState(() => _diabetesType = v ?? 'Type 2'),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _durationCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Duration (years)'),
                        validator: (v) {
                          final d = double.tryParse(v ?? '');
                          return (d == null || d < 0 || d > 100) ? 'Valid years required' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextFormField(
                        controller: _hba1cCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'HbA1c % (optional)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Contact Phone (optional)'),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _regimenCtrl,
                  decoration: const InputDecoration(labelText: 'Treatment Regimen (optional)'),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _notesCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Clinical Notes (optional)'),
                ),
                const SizedBox(height: 24),
                ElevatedButton(
                  onPressed: vm.isLoading ? null : _submit,
                  child: vm.isLoading
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : const Text('Save Patient Profile'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
