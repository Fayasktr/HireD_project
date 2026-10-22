import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';

/// Shared chrome for concern modal bottom sheets.
class ConcernSheetScaffold extends StatelessWidget {
  const ConcernSheetScaffold({
    super.key,
    required this.title,
    required this.child,
    required this.actionLabel,
    required this.onAction,
    this.actionEnabled = true,
    this.actionLoading = false,
    this.heightFactor = 0.9,
  });

  final String title;
  final Widget child;
  final String actionLabel;
  final VoidCallback onAction;
  final bool actionEnabled;
  final bool actionLoading;
  final double heightFactor;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * heightFactor,
        child: Column(
          children: [
            const SizedBox(height: AppDimensions.space12),
            const ConcernSheetGrabber(),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space12,
                AppDimensions.screenPaddingH,
                0,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: AppTextStyles.titleMedium(
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(
                      Icons.close_rounded,
                      color: AppColors.textSecondary,
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(
                  AppDimensions.screenPaddingH,
                  AppDimensions.space12,
                  AppDimensions.screenPaddingH,
                  AppDimensions.space16,
                ),
                child: child,
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space12,
                AppDimensions.screenPaddingH,
                AppDimensions.space16 + bottomInset,
              ),
              child: SizedBox(
                width: double.infinity,
                height: AppDimensions.inputHeight,
                child: FilledButton(
                  onPressed: actionEnabled && !actionLoading ? onAction : null,
                  child: actionLoading
                      ? const SizedBox(
                          width: AppDimensions.iconSm,
                          height: AppDimensions.iconSm,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.surfaceCard,
                          ),
                        )
                      : Text(actionLabel),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ConcernSheetGrabber extends StatelessWidget {
  const ConcernSheetGrabber({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.dragHandle,
          borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
        ),
        child: const SizedBox(
          width: AppDimensions.sheetGrabberWidth,
          height: AppDimensions.sheetGrabberHeight,
        ),
      ),
    );
  }
}
