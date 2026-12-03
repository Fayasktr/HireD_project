import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Tappable interested-regions field that opens [OfficeZonePickerSheet].
class OfficeZoneDropdownField extends StatelessWidget {
  const OfficeZoneDropdownField({
    super.key,
    required this.values,
    required this.onTap,
  });

  final List<HiredOfficeZone> values;
  final VoidCallback onTap;

  String get _label {
    if (values.isEmpty) return OnboardingStrings.officeZoneHint;
    if (values.length == 1) return values.first.name;
    if (values.length == 2) {
      return '${values[0].name}, ${values[1].name}';
    }
    return OnboardingStrings.regionsSelectedCount(values.length);
  }

  @override
  Widget build(BuildContext context) {
    final hasValue = values.isNotEmpty;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Ink(
          height: AppDimensions.inputHeight,
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space12,
            ),
            child: Row(
              children: [
                SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: SvgPicture.asset(
                    AppAssets.district,
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Text(
                    _label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.bodyLarge(
                      color: hasValue
                          ? AppColors.textPrimary
                          : AppColors.textMuted,
                    ),
                  ),
                ),
                SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: SvgPicture.asset(
                    AppAssets.chevronDown,
                    fit: BoxFit.contain,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
