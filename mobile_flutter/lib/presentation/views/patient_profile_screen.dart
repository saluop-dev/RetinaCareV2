import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/patient_viewmodel.dart';

class PatientProfileScreen extends StatefulWidget {
  const PatientProfileScreen({super.key});

  @override
  State<PatientProfileScreen> createState() => _PatientProfileScreenState();
}

class _PatientProfileScreenState extends State<PatientProfileScreen> {
  bool _isEditing = false;
  bool _initialized = false;

  final _nameCtrl = TextEditingController();
  final _ageCtrl = TextEditingController();
  final _durationCtrl = TextEditingController();
  final _hba1cCtrl = TextEditingController();
  final _regimenCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  String _sex = 'Male';
  String _diabetesType = 'Type 2';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_initialized) {
      _initialized = true;
      final id = ModalRoute.of(context)?.settings.arguments as String?;
      if (id != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) async {
          final p = await context.read<PatientViewModel>().loadPatientDetail(id);
          if (p != null && mounted) {
            _nameCtrl.text = p.fullName;
            _ageCtrl.text = p.age.toString();
            _durationCtrl.text = p.diabetesDurationYears.toString();
            _hba1cCtrl.text = p.hba1cPercentage?.toString() ?? '';
            _regimenCtrl.text = p.treatmentRegimen ?? '';
            _notesCtrl.text = p.clinicalNotes ?? '';
            setState(() {
              _sex = p.sex;
              _diabetesType = p.diabetesType;
            });
          }
        });
      }
    }
  }

  Future<void> _saveUpdate() async {
    final vm = context.read<PatientViewModel>();
    final id = vm.selectedPatient?.id;
    if (id == null) return;
    final ok = await vm.updatePatient(id, {
      'full_name': _nameCtrl.text.trim(),
      'age': int.tryParse(_ageCtrl.text.trim()) ?? vm.selectedPatient!.age,
      'sex': _sex,
      'diabetes_type': _diabetesType,
      'diabetes_duration_years': double.tryParse(_durationCtrl.text.trim()) ?? vm.selectedPatient!.diabetesDurationYears,
      'hba1c_percentage': _hba1cCtrl.text.trim().isEmpty ? null : double.tryParse(_hba1cCtrl.text.trim()),
      'treatment_regimen': _regimenCtrl.text.trim(),
      'clinical_notes': _notesCtrl.text.trim(),
    });
    if (ok && mounted) {
      setState(() => _isEditing = false);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Patient record updated')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<PatientViewModel>();
    final p = vm.selectedPatient;

    return Scaffold(
      appBar: AppBar(
        title: Text(p?.patientCode ?? 'Patient Profile'),
        actions: [
          if (p != null)
            TextButton(
              onPressed: () => setState(() => _isEditing = !_isEditing),
              child: Text(_isEditing ? 'Cancel' : 'Edit'),
            ),
        ],
      ),
      body: vm.isLoading && p == null
          ? const Center(child: CircularProgressIndicator())
          : p == null
              ? const Center(child: Text('Patient profile unavailable.'))
              : SingleChildScrollView(
                  padding: const EdgeInsets.all(20),
                  child: _isEditing
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
                            const SizedBox(height: 12),
                            TextField(controller: _ageCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Age')),
                            const SizedBox(height: 12),
                            DropdownButtonFormField<String>(
                              value: _sex,
                              decoration: const InputDecoration(labelText: 'Sex'),
                              items: const [
                                DropdownMenuItem(value: 'Male', child: Text('Male')),
                                DropdownMenuItem(value: 'Female', child: Text('Female')),
                                DropdownMenuItem(value: 'Other', child: Text('Other')),
                              ],
                              onChanged: (v) => setState(() => _sex = v ?? 'Male'),
                            ),
                            const SizedBox(height: 12),
                            DropdownButtonFormField<String>(
                              value: _diabetesType,
                              decoration: const InputDecoration(labelText: 'Diabetes Type'),
                              items: const [
                                DropdownMenuItem(value: 'Type 1', child: Text('Type 1')),
                                DropdownMenuItem(value: 'Type 2', child: Text('Type 2')),
                                DropdownMenuItem(value: 'Gestational', child: Text('Gestational')),
                                DropdownMenuItem(value: 'Prediabetes', child: Text('Prediabetes')),
                              ],
                              onChanged: (v) => setState(() => _diabetesType = v ?? 'Type 2'),
                            ),
                            const SizedBox(height: 12),
                            TextField(controller: _durationCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Diabetes Duration (years)')),
                            const SizedBox(height: 12),
                            TextField(controller: _hba1cCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'HbA1c %')),
                            const SizedBox(height: 12),
                            TextField(controller: _regimenCtrl, decoration: const InputDecoration(labelText: 'Treatment Regimen')),
                            const SizedBox(height: 12),
                            TextField(controller: _notesCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Clinical Notes')),
                            const SizedBox(height: 20),
                            ElevatedButton(onPressed: vm.isLoading ? null : _saveUpdate, child: const Text('Save Changes')),
                          ],
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(p.fullName, style: Theme.of(context).textTheme.headlineMedium),
                            const SizedBox(height: 4),
                            Text('${p.patientCode} · ${p.age} yrs · ${p.sex}', style: const TextStyle(color: RetinaCareTheme.mutedInk)),
                            const Divider(height: 32),
                            _InfoRow('Diabetes Type', p.diabetesType),
                            _InfoRow('Duration', '${p.diabetesDurationYears} years'),
                            _InfoRow('Latest HbA1c', p.hba1cPercentage != null ? '${p.hba1cPercentage}%' : 'Not recorded'),
                            _InfoRow('Regimen', p.treatmentRegimen ?? 'Not specified'),
                            _InfoRow('Clinical Notes', p.clinicalNotes ?? 'None recorded'),
                          ],
                        ),
                ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: RetinaCareTheme.mutedInk)),
          const SizedBox(height: 2),
          Text(value, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }
}
