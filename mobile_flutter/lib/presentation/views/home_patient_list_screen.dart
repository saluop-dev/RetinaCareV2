import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/auth_viewmodel.dart';
import 'package:retinacare_mobile/presentation/viewmodels/patient_viewmodel.dart';

class HomePatientListScreen extends StatefulWidget {
  const HomePatientListScreen({super.key});

  @override
  State<HomePatientListScreen> createState() => _HomePatientListScreenState();
}

class _HomePatientListScreenState extends State<HomePatientListScreen> {
  final _searchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<PatientViewModel>().loadPatients();
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final vm = context.watch<PatientViewModel>();
    final auth = context.watch<AuthViewModel>();
    final filters = ['All', 'Type 1', 'Type 2', 'Gestational'];

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Patients', style: TextStyle(fontWeight: FontWeight.w700)),
            if (auth.currentUser != null)
              Text(
                '${auth.currentUser!.fullName} · ${auth.currentUser!.role}',
                style: const TextStyle(fontSize: 12, color: RetinaCareTheme.mutedInk),
              ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => Navigator.pushNamed(context, '/settings'),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: RetinaCareTheme.primaryTeal,
        foregroundColor: Colors.white,
        onPressed: () => Navigator.pushNamed(context, '/patients/add'),
        icon: const Icon(Icons.person_add_alt_1_outlined),
        label: const Text('Add Patient'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: _searchCtrl,
              decoration: const InputDecoration(
                hintText: 'Search by patient name or ID...',
                prefixIcon: Icon(Icons.search),
              ),
              onChanged: (q) => vm.loadPatients(query: q),
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemBuilder: (_, i) {
                final f = filters[i];
                final active = vm.selectedFilter == f;
                return ChoiceChip(
                  label: Text(f),
                  selected: active,
                  onSelected: (_) => vm.loadPatients(filter: f),
                );
              },
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemCount: filters.length,
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: vm.isLoading
                ? const Center(child: CircularProgressIndicator())
                : vm.patients.isEmpty
                    ? const Center(child: Text('No patient records match your filter.'))
                    : RefreshIndicator(
                        onRefresh: () => vm.loadPatients(),
                        child: ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: vm.patients.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (_, idx) {
                            final p = vm.patients[idx];
                            return InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () => Navigator.pushNamed(
                                context,
                                '/patients/profile',
                                arguments: p.id,
                              ),
                              child: Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: RetinaCareTheme.cardBorder),
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(p.fullName, style: Theme.of(context).textTheme.titleMedium),
                                          const SizedBox(height: 4),
                                          Text(
                                            '${p.patientCode} · ${p.age} yrs · ${p.sex} · ${p.diabetesType} (${p.diabetesDurationYears.toStringAsFixed(0)} yrs)',
                                            style: const TextStyle(fontSize: 13, color: RetinaCareTheme.mutedInk),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const Icon(Icons.chevron_right, color: RetinaCareTheme.mutedInk),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}
