import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:flutter/material.dart';

/// Bottom sheet to pick one HireD office city.
class OfficeZonePickerSheet extends StatelessWidget {
  const OfficeZonePickerSheet({
    super.key,
    required this.zones,
    this.initial,
  });

  final List<HiredOfficeZone> zones;
  final HiredOfficeZone? initial;

  static Future<HiredOfficeZone?> show(
    BuildContext context, {
    required List<HiredOfficeZone> zones,
    HiredOfficeZone? initial,
  }) {
    return showModalBottomSheet<HiredOfficeZone>(
      context: context,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => OfficeZonePickerSheet(zones: zones, initial: initial),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space12,
          AppDimensions.screenPaddingH,
          AppDimensions.space16 + bottomInset,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: AppDimensions.sheetGrabberWidth,
                height: AppDimensions.sheetGrabberHeight,
                decoration: BoxDecoration(
                  color: AppColors.borderDefault,
                  borderRadius: BorderRadius.circular(
                    AppDimensions.sheetGrabberHeight / 2,
                  ),
                ),
              ),
            ),
            const SizedBox(height: AppDimensions.space16),
            Text(
              OnboardingStrings.selectOfficeZoneTitle,
              style: AppTextStyles.titleMedium(color: AppColors.textPrimary),
            ),
            const SizedBox(height: AppDimensions.space12),
            for (final zone in zones) ...[
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () => Navigator.pop(context, zone),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  child: Ink(
                    decoration: BoxDecoration(
                      color: zone.id == initial?.id
                          ? AppColors.brandLight
                          : AppColors.surfaceCard,
                      borderRadius:
                          BorderRadius.circular(AppDimensions.radiusMd),
                      border: Border.all(
                        color: zone.id == initial?.id
                            ? AppColors.primary
                            : AppColors.borderDefault,
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppDimensions.space16,
                        vertical: AppDimensions.space12,
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              zone.name,
                              style: AppTextStyles.bodyLarge(
                                color: AppColors.textPrimary,
                              ),
                            ),
                          ),
                          if (zone.id == initial?.id)
                            const Icon(
                              Icons.check_rounded,
                              color: AppColors.primary,
                              size: AppDimensions.iconSm,
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
            ],
          ],
        ),
      ),
    );
  }
}
