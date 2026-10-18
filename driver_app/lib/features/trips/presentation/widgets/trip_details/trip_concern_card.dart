import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

/// Full concern review details on the trip details screen.
class TripConcernCard extends StatelessWidget {
  const TripConcernCard({
    super.key,
    required this.concern,
    this.isLoading = false,
  });

  /// Prefer a fetched [Concern]; fall back to the trip list snapshot.
  factory TripConcernCard.fromLatest({
    Key? key,
    required TripLatestConcern latest,
    Concern? detail,
    bool isLoading = false,
  }) {
    return TripConcernCard(
      key: key,
      concern: detail ??
          Concern(
            id: latest.id,
            tripId: '',
            type: latest.type,
            reason: latest.reason,
            description: latest.description,
            status: latest.status,
            createdAt: latest.createdAt,
            remark: latest.remark,
          ),
      isLoading: isLoading,
    );
  }

  final Concern concern;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    final (bg, border, fg, icon, title) = switch (concern.status) {
      ConcernStatus.pendingReview => (
        AppColors.warningBannerFill,
        AppColors.warningBannerBorder,
        AppColors.warningText,
        Icons.hourglass_top_rounded,
        TripsStrings.concernUnderReview,
      ),
      ConcernStatus.approved => (
        AppColors.successLight,
        AppColors.successBorder,
        AppColors.successText,
        Icons.check_circle_outline_rounded,
        TripsStrings.concernApproved,
      ),
      ConcernStatus.rejected => (
        AppColors.errorLight,
        AppColors.errorBorder,
        AppColors.errorText,
        Icons.cancel_outlined,
        TripsStrings.concernRejected,
      ),
    };

    final typeLabel = concern.type == ConcernType.emergency
        ? TripsStrings.concernTypeEmergency
        : TripsStrings.concernTypePreTrip;
    final reasonLabel = TripsStrings.concernReasonLabel(concern.reason);
    final remark = concern.remark?.trim();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  TripsStrings.concernDetailsTitle,
                  style: AppTextStyles.titleSmall(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (isLoading)
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.space12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space8,
              vertical: AppDimensions.space8,
            ),
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              border: Border.all(color: border),
            ),
            child: Row(
              children: [
                Icon(icon, size: AppDimensions.iconSm, color: fg),
                const SizedBox(width: AppDimensions.space6),
                Expanded(
                  child: Text(
                    title,
                    style: AppTextStyles.caption(
                      color: fg,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          _DetailRow(label: TripsStrings.concernTypeLabelTitle, value: typeLabel),
          const SizedBox(height: AppDimensions.space8),
          _DetailRow(label: TripsStrings.concernReasonLabelTitle, value: reasonLabel),
          if (concern.description.trim().isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space8),
            _DetailRow(
              label: TripsStrings.concernDescriptionLabelTitle,
              value: concern.description.trim(),
            ),
          ],
          if (remark != null && remark.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space8),
            _DetailRow(
              label: TripsStrings.concernRemarkLabelTitle,
              value: remark,
            ),
          ],
          if (concern.location != null) ...[
            const SizedBox(height: AppDimensions.space8),
            _DetailRow(
              label: TripsStrings.concernLocationLabelTitle,
              value:
                  '${concern.location!.latitude.toStringAsFixed(4)}, '
                  '${concern.location!.longitude.toStringAsFixed(4)}',
            ),
          ],
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
        const SizedBox(height: 2),
        Text(
          value,
          style: AppTextStyles.bodySmall(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}
