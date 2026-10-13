import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:flutter/material.dart';

/// Logic-backed wallet screen. Phase 1 [EarningsScreen] stays on dummy data.
class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key, required this.controller});

  final WalletController controller;

  @override
  Widget build(BuildContext context) {
    throw UnimplementedError(controller.runtimeType.toString());
  }
}
