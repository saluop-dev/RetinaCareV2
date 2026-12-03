import 'dart:async';
import 'package:retinacare_mobile/core/constants/api_constants.dart';

class InactivityMonitor {
  Timer? _timer;
  final Duration timeout;
  final void Function() onTimeout;

  InactivityMonitor({
    this.timeout = ApiConstants.inactivityTimeout,
    required this.onTimeout,
  });

  void start() => reset();

  void reset() {
    _timer?.cancel();
    _timer = Timer(timeout, onTimeout);
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
  }
}
