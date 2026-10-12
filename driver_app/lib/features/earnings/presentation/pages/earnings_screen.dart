import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_disabled_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_empty_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_error_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loaded_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loading_view.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_title_bar.dart';
import 'package:flutter/material.dart';

/// Wallet tab. Phase 1 renders dummy totals and recent credits only.
class EarningsScreen extends StatefulWidget {
  const EarningsScreen({super.key});

  @override
  State<EarningsScreen> createState() => _EarningsScreenState();
}

class _EarningsScreenState extends State<EarningsScreen> {
  WalletPreviewStatus _status = EarningsDummyData.status; // PHASE1-DUMMY
  String _period = EarningsStrings.thisMonth;

  void _selectPeriod(String period) => setState(() => _period = period);

  void _retry() {
    setState(() => _status = WalletPreviewStatus.loaded); // PHASE1-DUMMY
  }

  @override
  Widget build(BuildContext context) {
    final showStatus =
        _status != WalletPreviewStatus.loading &&
        _status != WalletPreviewStatus.error;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            WalletTitleBar(showStatus: showStatus),
            Expanded(child: _body()),
          ],
        ),
      ),
    );
  }

  Widget _body() {
    return switch (_status) {
      WalletPreviewStatus.loading => const WalletLoadingView(),
      WalletPreviewStatus.error => WalletErrorView(onRetry: _retry),
      WalletPreviewStatus.empty => WalletEmptyView(
        summary: EarningsDummyData.empty, // PHASE1-DUMMY
        periodLabel: _period,
        onPeriodSelected: _selectPeriod,
      ),
      WalletPreviewStatus.disabled => WalletDisabledView(
        summary: EarningsDummyData.loaded, // PHASE1-DUMMY
        periodLabel: _period,
        onPeriodSelected: _selectPeriod,
      ),
      WalletPreviewStatus.loaded => WalletLoadedView(
        summary: EarningsDummyData.loaded, // PHASE1-DUMMY
        periodLabel: _period,
        onPeriodSelected: _selectPeriod,
      ),
    };
  }
}
