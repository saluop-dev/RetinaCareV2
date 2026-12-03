import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';
import 'package:retinacare_mobile/presentation/viewmodels/security_viewmodel.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    await Future.delayed(const Duration(milliseconds: 900));
    if (!mounted) return;
    final storage = context.read<SecureStorageService>();
    final securityVm = context.read<SecurityViewModel>();

    final onboardingDone = await storage.isOnboardingDone();
    if (!mounted) return;
    if (!onboardingDone) {
      Navigator.pushReplacementNamed(context, '/onboarding');
      return;
    }

    final token = await storage.getAccessToken();
    if (!mounted) return;
    if (token == null || token.isEmpty) {
      Navigator.pushReplacementNamed(context, '/login');
      return;
    }

    await securityVm.loadLockPreferences();
    if (!mounted) return;
    if (securityVm.hasPinConfigured || securityVm.isBiometricEnabled) {
      Navigator.pushReplacementNamed(context, '/pin-lock');
    } else {
      Navigator.pushReplacementNamed(context, '/patients');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: RetinaCareTheme.primaryTeal,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.14),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(Icons.remove_red_eye_outlined, color: Colors.white, size: 38),
            ),
            const SizedBox(height: 20),
            const Text(
              'RetinaCare',
              style: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, color: Colors.white),
            ),
            const SizedBox(height: 6),
            Text(
              'Diabetic Retinopathy Screening',
              style: TextStyle(fontSize: 14, color: Colors.white.withOpacity(0.8)),
            ),
            const SizedBox(height: 36),
            const SizedBox(
              width: 24,
              height: 24,
              child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
            ),
          ],
        ),
      ),
    );
  }
}
