import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/security_viewmodel.dart';

class SecuritySetupScreen extends StatefulWidget {
  const SecuritySetupScreen({super.key});

  @override
  State<SecuritySetupScreen> createState() => _SecuritySetupScreenState();
}

class _SecuritySetupScreenState extends State<SecuritySetupScreen> {
  final _pinCtrl = TextEditingController();
  final _confirmPinCtrl = TextEditingController();
  bool _enableBiometric = true;

  @override
  void dispose() {
    _pinCtrl.dispose();
    _confirmPinCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final pin = _pinCtrl.text.trim();
    if (pin.length != 4 || int.tryParse(pin) == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Enter a valid 4-digit PIN')));
      return;
    }
    if (pin != _confirmPinCtrl.text.trim()) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('PIN codes do not match')));
      return;
    }
    final sec = context.read<SecurityViewModel>();
    final ok = await sec.saveSecuritySetup(pin: pin, enableBiometrics: _enableBiometric);
    if (!mounted) return;
    if (ok) {
      Navigator.pushNamedAndRemoveUntil(context, '/patients', (_) => false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final sec = context.watch<SecurityViewModel>();
    return Scaffold(
      appBar: AppBar(title: const Text('Security Setup')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Protect Clinical Data', style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 8),
              const Text(
                'Set a 4-digit app PIN and optionally enable fingerprint / Face ID lock.',
                style: TextStyle(color: RetinaCareTheme.mutedInk),
              ),
              const SizedBox(height: 24),
              TextField(
                controller: _pinCtrl,
                maxLength: 4,
                obscureText: true,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Create 4-Digit PIN', counterText: ''),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _confirmPinCtrl,
                maxLength: 4,
                obscureText: true,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Confirm 4-Digit PIN', counterText: ''),
              ),
              const SizedBox(height: 14),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Enable Fingerprint / Biometric Unlock'),
                subtitle: const Text('Use device biometrics alongside your 4-digit PIN'),
                value: _enableBiometric,
                onChanged: (v) => setState(() => _enableBiometric = v),
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: sec.isLoading ? null : _save,
                child: sec.isLoading
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : const Text('Save & Continue'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
