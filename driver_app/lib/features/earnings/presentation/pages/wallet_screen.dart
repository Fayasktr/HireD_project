import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/earnings/di/earnings_injector.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/mappers/wallet_presentation_mapper.dart';
import 'package:driver_app/features/earnings/presentation/pages/all_transactions_screen.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_error_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loaded_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loading_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_title_bar.dart';
import 'package:material_ui/material_ui.dart';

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
      backgroundColor: AppColors.bg,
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
        interactionsEnabled: controller.periodSelectionEnabled,
        isTransactionsLoading: controller.isTransactionsLoading,
        showingCachedOffline: controller.showingCachedOffline,
        transactionsErrorMessage: controller.transactionsErrorMessage,
        onRetryTransactions: controller.retry,
        onRefresh: _refresh,
        onViewMore: controller.showingCachedOffline
            ? null
            : () => _openAllTransactions(context),
      ),
    };
  }

  Future<void> _openAllTransactions(BuildContext context) async {
    // Own controller so period filters never rewrite the home recent-5 list.
    final ledgerController = EarningsInjector.createWalletController()
      ..seedFromHome(controller);
    await Navigator.push<void>(
      context,
      MaterialPageRoute<void>(
        builder: (_) => AllTransactionsScreen(
          controller: ledgerController,
          mapper: mapper,
          nowUtc: nowUtc,
          utcOffset: utcOffset,
        ),
      ),
    );
    ledgerController.dispose();
  }

  Future<void> _refresh() {
    return controller.refresh(
      nowUtc: nowUtc ?? DateTime.now().toUtc(),
      utcOffset: utcOffset ?? DateTime.now().timeZoneOffset,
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
