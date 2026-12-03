import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/auth_viewmodel.dart';
import 'package:retinacare_mobile/presentation/viewmodels/security_viewmodel.dart';
import 'package:retinacare_mobile/presentation/views/logout_dialog.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AuthViewModel>().loadSessions();
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthViewModel>();
    final sec = context.watch<SecurityViewModel>();

    return Scaffold(
      appBar: AppBar(title: const Text('Settings & Security')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (auth.currentUser != null)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(auth.currentUser!.fullName, style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text('${auth.currentUser!.email} · ${auth.currentUser!.role}'),
            ),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.lock_reset),
            title: const Text('Change Password'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.pushNamed(context, '/change-password'),
          ),
          ListTile(
            leading: const Icon(Icons.pin_outlined),
            title: const Text('PIN & Biometric Lock'),
            subtitle: Text(sec.isBiometricEnabled ? 'PIN + Biometrics active' : 'PIN lock configured'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.pushNamed(context, '/security-setup'),
          ),
          ListTile(
            leading: const Icon(Icons.phonelink_lock),
            title: const Text('Lock App Now'),
            onTap: () {
              sec.lockApp();
              Navigator.pushReplacementNamed(context, '/pin-lock');
            },
          ),
          const Divider(height: 28),
          const Text('Active Sessions', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
          const SizedBox(height: 8),
          ...auth.activeSessions.where((s) => !s.isRevoked).map(
                (s) => ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.smartphone_outlined),
                  title: Text(s.deviceName + (s.isCurrent ? ' (This device)' : '')),
                  subtitle: Text('${s.deviceOs} · Active'),
                ),
              ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: RetinaCareTheme.dangerRed),
            icon: const Icon(Icons.devices_other),
            label: const Text('Log Out From All Devices'),
            onPressed: () async {
              final ok = await auth.logoutAllDevices();
              if (ok && context.mounted) {
                Navigator.pushNamedAndRemoveUntil(context, '/login', (_) => false);
              }
            },
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: RetinaCareTheme.primaryDark),
            onPressed: () => LogoutDialog.show(context),
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
  }
}
