import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/core/security/inactivity_monitor.dart';
import 'package:retinacare_mobile/presentation/viewmodels/security_viewmodel.dart';

class PinLockScreen extends StatefulWidget {
  const PinLockScreen({super.key});

  @override
  State<PinLockScreen> createState() => _PinLockScreenState();
}

class _PinLockScreenState extends State<PinLockScreen> {
  String _pin = '';

  void _appendDigit(String d) {
    if (_pin.length >= 4) return;
    setState(() => _pin += d);
    if (_pin.length == 4) _verify();
  }

  void _backspace() {
    if (_pin.isEmpty) return;
    setState(() => _pin = _pin.substring(0, _pin.length - 1));
  }

  Future<void> _verify() async {
    final sec = context.read<SecurityViewModel>();
    final ok = await sec.unlockWithPin(_pin);
    if (!mounted) return;
    if (ok) {
      context.read<InactivityMonitor>().start();
      Navigator.pushReplacementNamed(context, '/patients');
    } else {
      setState(() => _pin = '');
    }
  }

  Future<void> _tryBiometric() async {
    final sec = context.read<SecurityViewModel>();
    final ok = await sec.unlockWithBiometrics();
    if (!mounted) return;
    if (ok) {
      context.read<InactivityMonitor>().start();
      Navigator.pushReplacementNamed(context, '/patients');
    }
  }

  @override
  Widget build(BuildContext context) {
    final sec = context.watch<SecurityViewModel>();
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              const Icon(Icons.lock_outline, size: 40, color: RetinaCareTheme.primaryTeal),
              const SizedBox(height: 16),
              Text('Enter RetinaCare PIN', style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 6),
              const Text('Unlock your protected clinical session', style: TextStyle(color: RetinaCareTheme.mutedInk)),
              const SizedBox(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  4,
                  (i) => Container(
                    margin: const EdgeInsets.symmetric(horizontal: 10),
                    width: 16,
                    height: 16,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: i < _pin.length ? RetinaCareTheme.primaryTeal : RetinaCareTheme.cardBorder,
                    ),
                  ),
                ),
              ),
              if (sec.errorMessage != null) ...[
                const SizedBox(height: 14),
                Text(sec.errorMessage!, style: const TextStyle(color: RetinaCareTheme.dangerRed, fontSize: 13)),
              ],
              const SizedBox(height: 28),
              Wrap(
                spacing: 24,
                runSpacing: 16,
                alignment: WrapAlignment.center,
                children: [
                  for (final d in ['1', '2', '3', '4', '5', '6', '7', '8', '9'])
                    _KeypadButton(label: d, onTap: () => _appendDigit(d)),
                  _KeypadButton(
                    icon: Icons.fingerprint,
                    onTap: sec.isBiometricEnabled ? _tryBiometric : null,
                  ),
                  _KeypadButton(label: '0', onTap: () => _appendDigit('0')),
                  _KeypadButton(icon: Icons.backspace_outlined, onTap: _backspace),
                ],
              ),
              const Spacer(),
              TextButton(
                onPressed: () => Navigator.pushReplacementNamed(context, '/login'),
                child: const Text('Sign In With Password'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KeypadButton extends StatelessWidget {
  final String? label;
  final IconData? icon;
  final VoidCallback? onTap;

  const _KeypadButton({this.label, this.icon, this.onTap});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 72,
      height: 72,
      child: OutlinedButton(
        style: OutlinedButton.styleFrom(
          shape: const CircleBorder(),
          side: const BorderSide(color: RetinaCareTheme.cardBorder),
        ),
        onPressed: onTap,
        child: label != null
            ? Text(label!, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600, color: RetinaCareTheme.primaryDark))
            : Icon(icon, color: onTap == null ? RetinaCareTheme.cardBorder : RetinaCareTheme.primaryTeal),
      ),
    );
  }
}
