import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _controller = PageController();
  int _page = 0;

  final List<({String title, String body, IconData icon})> _slides = const [
    (
      title: 'Verified Clinical Access',
      body: 'Role-based clinician onboarding with Email or SMS one-time verification.',
      icon: Icons.verified_user_outlined,
    ),
    (
      title: 'Protected Patient Profiles',
      body: 'Maintain accurate diabetic history, HbA1c records, and clinician attribution.',
      icon: Icons.folder_shared_outlined,
    ),
    (
      title: 'Biometric & Session Defense',
      body: 'Hardware-backed PIN lock, fingerprint unlock, and instant remote sign-out.',
      icon: Icons.fingerprint,
    ),
  ];

  Future<void> _finish() async {
    await context.read<SecureStorageService>().setOnboardingDone();
    if (!mounted) return;
    Navigator.pushReplacementNamed(context, '/login');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(onPressed: _finish, child: const Text('Skip')),
              ),
              Expanded(
                child: PageView.builder(
                  controller: _controller,
                  onPageChanged: (i) => setState(() => _page = i),
                  itemCount: _slides.length,
                  itemBuilder: (_, i) {
                    final slide = _slides[i];
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 112,
                          height: 112,
                          decoration: BoxDecoration(
                            color: RetinaCareTheme.primaryTeal.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(28),
                          ),
                          child: Icon(slide.icon, size: 54, color: RetinaCareTheme.primaryTeal),
                        ),
                        const SizedBox(height: 32),
                        Text(slide.title, style: Theme.of(context).textTheme.headlineMedium, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        Text(
                          slide.body,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 15, height: 1.5, color: RetinaCareTheme.mutedInk),
                        ),
                      ],
                    );
                  },
                ),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  _slides.length,
                  (i) => Container(
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    width: _page == i ? 24 : 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: _page == i ? RetinaCareTheme.primaryTeal : RetinaCareTheme.cardBorder,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 28),
              ElevatedButton(
                onPressed: _page < _slides.length - 1
                    ? () => _controller.nextPage(duration: const Duration(milliseconds: 220), curve: Curves.easeOut)
                    : _finish,
                child: Text(_page < _slides.length - 1 ? 'Continue' : 'Get Started'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
