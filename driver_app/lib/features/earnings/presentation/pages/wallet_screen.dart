import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/mappers/wallet_presentation_mapper.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_empty_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_error_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loaded_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loading_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_title_bar.dart';
import 'package:flutter/material.dart';

/// Logic-backed wallet screen wired to [WalletController].
class WalletScreen extends StatelessWidget {
  const WalletScreen({
    super.key,
    required this.controller,
    this.mapper = const WalletPresentationMapper(),
    this.nowUtc,
    this.utcOffset,
  });

  final WalletController controller;
  final WalletPresentationMapper mapper;

  /// Optional clock overrides for widget tests.
  final DateTime? nowUtc;
  final Duration? utcOffset;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final showStatus =
                controller.status != WalletStatus.loading &&
                controller.status != WalletStatus.error;

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                WalletTitleBar(showStatus: showStatus),
                Expanded(child: _body()),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _body() {
    return switch (controller.status) {
      WalletStatus.loading => const WalletLoadingView(),
      WalletStatus.error => WalletErrorView(
        message: controller.errorMessage,
        onRetry: controller.retry,
      ),
      WalletStatus.empty => WalletEmptyView(
        summary: _preview(),
        period: controller.period,
        periodEarningsLabel: controller.periodEarningsLabel,
        onPeriodSelected: controller.selectPeriod,
      ),
      WalletStatus.loaded => WalletLoadedView(
        summary: _preview(),
        period: controller.period,
        periodEarningsLabel: controller.periodEarningsLabel,
        onPeriodSelected: controller.selectPeriod,
      ),
    };
  }

  WalletSummaryPreview _preview() {
    final snapshot = controller.snapshot;
    if (snapshot == null) {
      throw StateError('Wallet snapshot missing for ${controller.status}');
    }

    return mapper.toPreview(
      snapshot: snapshot,
      nowUtc: nowUtc ?? DateTime.now().toUtc(),
      utcOffset: utcOffset ?? DateTime.now().timeZoneOffset,
    );
  }
}
