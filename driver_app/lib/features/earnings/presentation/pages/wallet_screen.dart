import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/mappers/wallet_presentation_mapper.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_custom_range_dialog.dart';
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
                Expanded(child: _body(context)),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _body(BuildContext context) {
    return switch (controller.status) {
      WalletStatus.loading => const WalletLoadingView(),
      WalletStatus.error => WalletErrorView(
        message: controller.errorMessage,
        onRetry: controller.retry,
      ),
      WalletStatus.empty || WalletStatus.loaded => WalletLoadedView(
        summary: _preview(),
        periodLabel: controller.periodLabel,
        onPeriodSelected: (period) => _onPeriodSelected(context, period),
        interactionsEnabled: controller.periodSelectionEnabled,
        isTransactionsLoading: controller.isTransactionsLoading,
        transactionsErrorMessage: controller.transactionsErrorMessage,
        onRetryTransactions: controller.retryTransactions,
        onRefresh: _refresh,
      ),
    };
  }

  Future<void> _refresh() {
    return controller.refresh(
      nowUtc: nowUtc ?? DateTime.now().toUtc(),
      utcOffset: utcOffset ?? DateTime.now().timeZoneOffset,
    );
  }

  Future<void> _onPeriodSelected(
    BuildContext context,
    WalletPeriod period,
  ) async {
    if (period != WalletPeriod.custom) {
      await controller.selectPeriod(period);
      return;
    }

    final clock = nowUtc?.add(utcOffset ?? Duration.zero) ?? DateTime.now();
    final lastSelectable = DateTime(clock.year, clock.month, clock.day);
    final existingStart = controller.customStartLocalDate;
    final existingEnd = controller.customEndLocalDate;
    final initialRange = existingStart != null && existingEnd != null
        ? DateTimeRange(start: existingStart, end: existingEnd)
        : DateTimeRange(
            start: DateTime(clock.year, clock.month),
            end: lastSelectable,
          );

    final range = await showWalletCustomRangeDialog(
      context: context,
      firstDate: DateTime(2020),
      lastDate: lastSelectable,
      initialDateRange: initialRange,
    );

    if (!context.mounted || range == null) return;

    await controller.selectCustomRange(
      startLocalDate: range.start,
      endLocalDate: range.end,
    );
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
