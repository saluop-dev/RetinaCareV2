import 'package:flutter/material.dart';
import 'package:retinacare_mobile/app/theme.dart';

class SessionExpiredScreen extends StatelessWidget {
  const SessionExpiredScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(Icons.timer_off_outlined, size: 56, color: RetinaCareTheme.dangerRed),
              const SizedBox(height: 20),
              Text('Session Expired', style: Theme.of(context).textTheme.headlineMedium, textAlign: TextAlign.center),
              const SizedBox(height: 10),
              const Text(
                'Your session timed out due to inactivity or was terminated remotely. Please sign in again to continue.',
                textAlign: TextAlign.center,
                style: TextStyle(color: RetinaCareTheme.mutedInk, height: 1.5),
              ),
              const SizedBox(height: 28),
              ElevatedButton(
                onPressed: () => Navigator.pushNamedAndRemoveUntil(context, '/login', (_) => false),
                child: const Text('Return to Sign In'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
