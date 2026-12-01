import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// App bar used by early onboarding steps: back, cancel, and "Step n of N".
class OnboardingStepAppBar extends StatelessWidget
    implements PreferredSizeWidget {
  const OnboardingStepAppBar({
    super.key,
    required this.currentStep,
    required this.totalSteps,
  });

  final int currentStep;
  final int totalSteps;

  @override
  Size get preferredSize => const Size.fromHeight(AppDimensions.appBarHeight);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      automaticallyImplyLeading: false,
      toolbarHeight: AppDimensions.appBarHeight,
      backgroundColor: AppColors.background,
      titleSpacing: AppDimensions.screenPaddingH,
      title: Row(
        children: [
          _BackButton(onPressed: () => Navigator.maybePop(context)),
        ],
      ),
      actions: [
        const CancelOnboardingButton(),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.screenPaddingH),
          child: Center(
            child: Text(
              OnboardingStrings.stepLabel(currentStep, totalSteps),
              style: AppTextStyles.bodySmall(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _BackButton extends StatelessWidget {
  const _BackButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: MaterialLocalizations.of(context).backButtonTooltip,
      child: Material(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: InkWell(
          onTap: onPressed,
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          child: SizedBox.square(
            dimension: AppDimensions.backButtonSize,
            child: Center(child: SvgPicture.asset(AppAssets.arrowBack)),
          ),
        ),
      ),
    );
  }
}