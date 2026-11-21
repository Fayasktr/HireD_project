import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/services/odometer_gps_cross_check.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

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
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      isDismissible: false,
      enableDrag: false,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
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
    final stats = <String>[
      if (widget.odometerDistanceKm != null)
        'Odometer ${widget.odometerDistanceKm!.toStringAsFixed(1)} km',
      if (widget.gpsDistanceKm != null)
        'GPS ${widget.gpsDistanceKm!.toStringAsFixed(1)} km',
      if (widget.discrepancyPercent != null)
        'Diff ${widget.discrepancyPercent!.toStringAsFixed(1)}%',
    ].join(' · ');

    return Padding(
      padding: EdgeInsets.fromLTRB(
        AppDimensions.space16,
        AppDimensions.space12,
        AppDimensions.space16,
        AppDimensions.space16 + bottomInset,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Container(
              width: AppDimensions.sheetGrabberWidth,
              height: AppDimensions.sheetGrabberHeight,
              decoration: BoxDecoration(
                color: AppColors.borderStrong,
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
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
            const SizedBox(height: AppDimensions.space8),
            Text(
              stats,
              style: AppTextStyles.caption(color: AppColors.textMuted),
            ),
          ],
          const SizedBox(height: AppDimensions.space16),
          TextField(
            controller: _controller,
            autofocus: true,
            maxLines: 5,
            maxLength: OdometerGpsCrossCheck.explanationMaxLength,
            decoration: const InputDecoration(
              labelText: TripsStrings.driverExplanationLabel,
              alignLabelWithHint: true,
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          FilledButton(
            onPressed: _submit,
            child: const Text(TripsStrings.submitExplanation),
          ),
        ],
      ),
    );
  }
}
