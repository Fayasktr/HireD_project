import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/services/odometer_gps_cross_check.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/shared/widgets/app_bottom_sheet.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Post-close Step 2 modal: collect `driverExplanation` only.
class DiscrepancyExplanationSheet extends StatefulWidget {
  const DiscrepancyExplanationSheet({
    super.key,
    this.discrepancyPercent,
    this.odometerDistanceKm,
    this.gpsDistanceKm,
  });

  final double? discrepancyPercent;
  final double? odometerDistanceKm;
  final double? gpsDistanceKm;

  /// Returns trimmed explanation text, or `null` if dismissed without submit.
  static Future<String?> show(
    BuildContext context, {
    double? discrepancyPercent,
    double? odometerDistanceKm,
    double? gpsDistanceKm,
  }) {
    return showAppBottomSheet<String>(
      context: context,
      isDismissible: false,
      enableDrag: false,
      builder: (context) => DiscrepancyExplanationSheet(
        discrepancyPercent: discrepancyPercent,
        odometerDistanceKm: odometerDistanceKm,
        gpsDistanceKm: gpsDistanceKm,
      ),
    );
  }

  @override
  State<DiscrepancyExplanationSheet> createState() =>
      _DiscrepancyExplanationSheetState();
}

class _DiscrepancyExplanationSheetState
    extends State<DiscrepancyExplanationSheet> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final text = _controller.text.trim();
    if (!OdometerGpsCrossCheck.isExplanationValid(text)) {
      AppSnackBar.error(context, TripsStrings.explanationRequired);
      return;
    }
    Navigator.of(context).pop(text);
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    // Never show discrepancy % / thresholds (hire-d-ui skill).
    final stats = <String>[
      if (widget.odometerDistanceKm != null)
        'Odometer: ${widget.odometerDistanceKm!.toStringAsFixed(1)} km',
      if (widget.gpsDistanceKm != null)
        'Tracked route: ${widget.gpsDistanceKm!.toStringAsFixed(1)} km',
    ].join(' · ');

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        AppDimensions.space24,
        AppDimensions.space12,
        AppDimensions.space24,
        AppDimensions.space24 + bottomInset,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            TripsStrings.discrepancyTitle,
            style: AppTextStyles.titleMedium(),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            TripsStrings.discrepancySubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          if (stats.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppDimensions.space12),
              decoration: BoxDecoration(
                color: AppColors.warningLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                border: Border.all(color: AppColors.warningBorder),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.straighten_rounded,
                    size: AppDimensions.iconSm,
                    color: AppColors.warningText,
                  ),
                  const SizedBox(width: AppDimensions.space8),
                  Expanded(
                    child: Text(
                      stats,
                      style: AppTextStyles.dataMono(
                        color: AppColors.warningText,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: AppDimensions.space16),
          Text(
            TripsStrings.driverExplanationLabel,
            style: AppTextStyles.fieldLabel(),
          ),
          const SizedBox(height: AppDimensions.space8),
          TextField(
            controller: _controller,
            autofocus: true,
            maxLines: 5,
            minLines: 4,
            maxLength: OdometerGpsCrossCheck.explanationMaxLength,
            style: AppTextStyles.bodyLarge(),
            decoration: InputDecoration(
              hintText: TripsStrings.driverExplanationLabel,
              alignLabelWithHint: true,
              filled: true,
              fillColor: AppColors.surfaceAlt,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                borderSide: const BorderSide(color: AppColors.borderDefault),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                borderSide: const BorderSide(color: AppColors.borderDefault),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                borderSide: const BorderSide(
                  color: AppColors.borderFocus,
                  width: 1.5,
                ),
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
          AppButton(
            label: TripsStrings.submitExplanation,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
