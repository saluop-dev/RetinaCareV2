import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/auth_viewmodel.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _licenseCtrl = TextEditingController();
  final _clinicCtrl = TextEditingController(text: 'RetinaCare Screening Clinic');
  final _passwordCtrl = TextEditingController();
  String _role = 'clinician';
  String _otpChannel = 'email';

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _licenseCtrl.dispose();
    _clinicCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final auth = context.read<AuthViewModel>();
    final ok = await auth.register(
      fullName: _nameCtrl.text.trim(),
      email: _emailCtrl.text.trim(),
      phoneNumber: _phoneCtrl.text.trim(),
      medicalLicenseId: _licenseCtrl.text.trim(),
      clinicName: _clinicCtrl.text.trim(),
      role: _role,
      otpChannel: _otpChannel,
      password: _passwordCtrl.text,
    );
    if (!mounted) return;
    if (ok) {
      Navigator.pushReplacementNamed(context, '/otp-verification');
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    return Scaffold(
      appBar: AppBar(title: const Text('Register Clinician')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (auth.errorMessage != null)
                  Container(
                    padding: const EdgeInsets.all(12),
                    margin: const EdgeInsets.only(bottom: 16),
                    decoration: BoxDecoration(
                      color: RetinaCareTheme.dangerRed.withOpacity(0.08),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(auth.errorMessage!, style: const TextStyle(color: RetinaCareTheme.dangerRed)),
                  ),
                TextFormField(
                  controller: _nameCtrl,
                  decoration: const InputDecoration(labelText: 'Full Name'),
                  validator: (v) => (v == null || v.trim().length < 2) ? 'Enter your full name' : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Work Email'),
                  validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone Number (for SMS OTP)'),
                  validator: (v) => (_otpChannel == 'sms' && (v == null || v.trim().length < 7))
                      ? 'Phone number required for SMS OTP'
                      : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _licenseCtrl,
                  decoration: const InputDecoration(labelText: 'Medical License ID'),
                  validator: (v) => (v == null || v.trim().isEmpty) ? 'Medical license ID is required' : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _clinicCtrl,
                  decoration: const InputDecoration(labelText: 'Clinic / Hospital Name'),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: _role,
                  decoration: const InputDecoration(labelText: 'Clinical Role'),
                  items: const [
                    DropdownMenuItem(value: 'clinician', child: Text('Screening Clinician')),
                    DropdownMenuItem(value: 'ophthalmologist', child: Text('Ophthalmologist')),
                  ],
                  onChanged: (v) => setState(() => _role = v ?? 'clinician'),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: _otpChannel,
                  decoration: const InputDecoration(labelText: 'OTP Verification Channel'),
                  items: const [
                    DropdownMenuItem(value: 'email', child: Text('Email OTP')),
                    DropdownMenuItem(value: 'sms', child: Text('SMS OTP')),
                  ],
                  onChanged: (v) => setState(() => _otpChannel = v ?? 'email'),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _passwordCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Password (min 8 chars)'),
                  validator: (v) => (v == null || v.length < 8) ? 'Minimum 8 characters required' : null,
                ),
                const SizedBox(height: 24),
                ElevatedButton(
                  onPressed: auth.isLoading ? null : _submit,
                  child: auth.isLoading
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : const Text('Create Account & Send OTP'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
