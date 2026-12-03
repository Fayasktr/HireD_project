import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Skeleton shown while wallet figures are not ready.
class WalletLoadingView extends StatelessWidget {
  const WalletLoadingView({super.key});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: EarningsStrings.loadingLabel,
      child: ListView(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        children: const [
          _Block(height: 180),
          SizedBox(height: AppDimensions.space16),
          _Block(height: 72),
          SizedBox(height: AppDimensions.space24),
          _Block(height: 88),
          SizedBox(height: AppDimensions.space12),
          _Block(height: 88),
          SizedBox(height: AppDimensions.space12),
          _Block(height: 88),
        ],
      ),
    );
  }
}

class _Block extends StatelessWidget {
  const _Block({required this.height});

  final double height;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: SizedBox(height: height, width: double.infinity),
    );
  }
}
