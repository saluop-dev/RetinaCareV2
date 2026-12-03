import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/core/network/dio_client.dart';
import 'package:retinacare_mobile/core/security/biometric_service.dart';
import 'package:retinacare_mobile/core/security/inactivity_monitor.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';
import 'package:retinacare_mobile/data/repositories/auth_repository.dart';
import 'package:retinacare_mobile/data/repositories/patient_repository.dart';
import 'package:retinacare_mobile/presentation/viewmodels/auth_viewmodel.dart';
import 'package:retinacare_mobile/presentation/viewmodels/patient_viewmodel.dart';
import 'package:retinacare_mobile/presentation/viewmodels/security_viewmodel.dart';
import 'package:retinacare_mobile/presentation/views/add_patient_screen.dart';
import 'package:retinacare_mobile/presentation/views/change_password_screen.dart';
import 'package:retinacare_mobile/presentation/views/forgot_password_screen.dart';
import 'package:retinacare_mobile/presentation/views/home_patient_list_screen.dart';
import 'package:retinacare_mobile/presentation/views/login_screen.dart';
import 'package:retinacare_mobile/presentation/views/onboarding_screen.dart';
import 'package:retinacare_mobile/presentation/views/otp_verification_screen.dart';
import 'package:retinacare_mobile/presentation/views/patient_profile_screen.dart';
import 'package:retinacare_mobile/presentation/views/pin_lock_screen.dart';
import 'package:retinacare_mobile/presentation/views/register_screen.dart';
import 'package:retinacare_mobile/presentation/views/reset_password_screen.dart';
import 'package:retinacare_mobile/presentation/views/security_setup_screen.dart';
import 'package:retinacare_mobile/presentation/views/session_expired_screen.dart';
import 'package:retinacare_mobile/presentation/views/settings_screen.dart';
import 'package:retinacare_mobile/presentation/views/splash_screen.dart';

final GlobalKey<NavigatorState> rootNavigatorKey = GlobalKey<NavigatorState>();

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final storage = SecureStorageService();
  final biometric = BiometricService();

  void handleSessionExpired() {
    storage.clearTokens();
    rootNavigatorKey.currentState?.pushNamedAndRemoveUntil('/session-expired', (_) => false);
  }

  final dioClient = DioClient(storage: storage, onSessionExpired: handleSessionExpired);
  final authRepo = AuthRepository(dioClient);
  final patientRepo = PatientRepository(dioClient);
  final inactivityMonitor = InactivityMonitor(onTimeout: handleSessionExpired);

  runApp(
    MultiProvider(
      providers: [
        Provider<SecureStorageService>.value(value: storage),
        Provider<InactivityMonitor>.value(value: inactivityMonitor),
        ChangeNotifierProvider(create: (_) => AuthViewModel(authRepo, storage)),
        ChangeNotifierProvider(create: (_) => SecurityViewModel(authRepo, storage, biometric)),
        ChangeNotifierProvider(create: (_) => PatientViewModel(patientRepo)),
      ],
      child: RetinaCareApp(inactivityMonitor: inactivityMonitor),
    ),
  );
}

class RetinaCareApp extends StatefulWidget {
  final InactivityMonitor inactivityMonitor;
  const RetinaCareApp({super.key, required this.inactivityMonitor});

  @override
  State<RetinaCareApp> createState() => _RetinaCareAppState();
}

class _RetinaCareAppState extends State<RetinaCareApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.inactivityMonitor.stop();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      final authVm = context.read<AuthViewModel>();
      final securityVm = context.read<SecurityViewModel>();
      if (authVm.currentUser != null && (securityVm.hasPinConfigured || securityVm.isBiometricEnabled)) {
        securityVm.lockApp();
      }
    } else if (state == AppLifecycleState.resumed) {
      final securityVm = context.read<SecurityViewModel>();
      if (securityVm.isLocked) {
        rootNavigatorKey.currentState?.pushReplacementNamed('/pin-lock');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) => widget.inactivityMonitor.reset(),
      child: MaterialApp(
        title: 'RetinaCare',
        navigatorKey: rootNavigatorKey,
        debugShowCheckedModeBanner: false,
        theme: RetinaCareTheme.light(),
        initialRoute: '/splash',
        routes: {
          '/splash': (_) => const SplashScreen(),
          '/onboarding': (_) => const OnboardingScreen(),
          '/login': (_) => const LoginScreen(),
          '/register': (_) => const RegisterScreen(),
          '/otp-verification': (_) => const OtpVerificationScreen(),
          '/forgot-password': (_) => const ForgotPasswordScreen(),
          '/reset-password': (_) => const ResetPasswordScreen(),
          '/security-setup': (_) => const SecuritySetupScreen(),
          '/pin-lock': (_) => const PinLockScreen(),
          '/patients': (_) => const HomePatientListScreen(),
          '/patients/add': (_) => const AddPatientScreen(),
          '/patients/profile': (_) => const PatientProfileScreen(),
          '/settings': (_) => const SettingsScreen(),
          '/change-password': (_) => const ChangePasswordScreen(),
          '/session-expired': (_) => const SessionExpiredScreen(),
        },
      ),
    );
  }
}
