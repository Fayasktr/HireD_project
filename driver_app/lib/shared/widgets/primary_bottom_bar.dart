import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import '../../config/theme/app_colors.dart';

/// Sticky bottom bar with a primary gradient CTA.
class PrimaryBottomBar extends StatelessWidget {
  const PrimaryBottomBar({
    super.key,
    required this.label,
    required this.onPressed,
    this.enabled = true,
    this.isLoading = false,
  });

  final String label;
  final VoidCallback onPressed;
  final bool enabled;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV,
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV + bottomInset,
      ),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(
          top: BorderSide(color: AppColors.borderDefault),
        ),
        boxShadow: AppDimensions.elevation1,
      ),
      child: AppButton(
        label: label,
        onPressed: onPressed,
        enabled: enabled,
        isLoading: isLoading,
      ),
    );
  }
}
