import 'package:driver_app/features/earnings/di/earnings_injector.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/pages/wallet_screen.dart';
import 'package:material_ui/material_ui.dart';

/// Earnings tab — loads the signed-in driver's wallet from the API.
class EarningsScreen extends StatefulWidget {
  const EarningsScreen({super.key, this.controller});

  /// Optional override for tests. Production uses [EarningsInjector].
  final WalletController? controller;

  @override
  State<EarningsScreen> createState() => _EarningsScreenState();
}

class _EarningsScreenState extends State<EarningsScreen> {
  late final WalletController _controller =
      widget.controller ?? EarningsInjector.createWalletController();
  late final bool _ownsController = widget.controller == null;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    if (_ownsController) _controller.dispose();
    super.dispose();
  }

  void _load() {
    final now = DateTime.now();
    _controller.load(nowUtc: now.toUtc(), utcOffset: now.timeZoneOffset);
  }

  @override
  Widget build(BuildContext context) {
    return WalletScreen(controller: _controller);
  }
}
