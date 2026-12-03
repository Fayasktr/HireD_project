import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Today, unavailable, pending, rejected, and trip-assigned key.
class AvailabilityLegend extends StatelessWidget {
  const AvailabilityLegend({super.key});

  @override
  Widget build(BuildContext context) {
    return const Wrap(
      spacing: AppDimensions.space16,
      runSpacing: AppDimensions.space8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        _LegendItem(marker: _TodayMarker(), label: AvailabilityStrings.today),
        _LegendItem(
          marker: _UnavailableMarker(),
          label: AvailabilityStrings.unavailable,
        ),
        _LegendItem(
          marker: _PendingMarker(),
          label: AvailabilityStrings.leavePending,
        ),
        _LegendItem(
          marker: _RejectedMarker(),
          label: AvailabilityStrings.leaveRejected,
        ),
        _LegendItem(
          marker: _TripMarker(),
          label: AvailabilityStrings.tripAssigned,
        ),
      ],
    );
  }
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({required this.marker, required this.label});

  final Widget marker;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        marker,
        const SizedBox(width: AppDimensions.space8),
        Text(
          label,
          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
        ),
      ],
    );
  }
}

class _TodayMarker extends StatelessWidget {
  const _TodayMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.space16,
      height: AppDimensions.space16,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.primary),
      ),
    );
  }
}

class _UnavailableMarker extends StatelessWidget {
  const _UnavailableMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.space16,
      height: AppDimensions.space16,
      decoration: const BoxDecoration(
        color: AppColors.errorContainer,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Container(
          width: AppDimensions.space6,
          height: AppDimensions.space6,
          decoration: const BoxDecoration(
            color: AppColors.error,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );
  }
}

class _PendingMarker extends StatelessWidget {
  const _PendingMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.space16,
      height: AppDimensions.space16,
      decoration: const BoxDecoration(
        color: AppColors.warningLight,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Container(
          width: AppDimensions.space6,
          height: AppDimensions.space6,
          decoration: const BoxDecoration(
            color: AppColors.warning,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );
  }
}

class _RejectedMarker extends StatelessWidget {
  const _RejectedMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.space16,
      height: AppDimensions.space16,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.textMuted),
      ),
    );
  }
}

class _TripMarker extends StatelessWidget {
  const _TripMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.space16,
      height: AppDimensions.space16,
      decoration: const BoxDecoration(
        color: AppColors.successLight,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Container(
          width: AppDimensions.space6,
          height: AppDimensions.space6,
          decoration: const BoxDecoration(
            color: AppColors.success,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );
  }
}
