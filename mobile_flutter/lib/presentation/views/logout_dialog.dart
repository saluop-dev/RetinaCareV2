import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:retinacare_mobile/app/theme.dart';
import 'package:retinacare_mobile/presentation/viewmodels/auth_viewmodel.dart';

class LogoutDialog {
  static Future<void> show(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign Out of RetinaCare?'),
        content: const Text('Your current session token will be revoked on this device.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: RetinaCareTheme.dangerRed, minimumSize: const Size(96, 40)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      await context.read<AuthViewModel>().logoutCurrentDevice();
      if (context.mounted) {
        Navigator.pushNamedAndRemoveUntil(context, '/login', (_) => false);
      }
    }
  }
}
