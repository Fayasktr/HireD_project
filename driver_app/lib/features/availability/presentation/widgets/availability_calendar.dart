import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/availability_day.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_surface_card.dart';
import 'package:flutter/material.dart';

/// Month calendar. Blank leading cells keep the week starting on Monday.
class AvailabilityCalendar extends StatelessWidget {
  const AvailabilityCalendar({
    super.key,
    required this.monthLabel,
    required this.cells,
    required this.onPreviousMonth,
    required this.onNextMonth,
    required this.onDayTapped,
  });

  final String monthLabel;
  final List<AvailabilityDay?> cells;
  final VoidCallback onPreviousMonth;
  final VoidCallback onNextMonth;
  final ValueChanged<DateTime> onDayTapped;

  @override
  Widget build(BuildContext context) {
    return AvailabilitySurfaceCard(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: AppDimensions.space8),
        child: Column(
          children: [
            _MonthHeader(
              label: monthLabel,
              onPreviousMonth: onPreviousMonth,
              onNextMonth: onNextMonth,
            ),
            const _WeekdayHeader(),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              padding: EdgeInsets.zero,
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: DateTime.daysPerWeek,
                mainAxisExtent: AppDimensions.minTouchTarget,
              ),
              itemCount: cells.length,
              itemBuilder: (context, index) {
                final day = cells[index];
                if (day == null) {
                  return const SizedBox(height: AppDimensions.minTouchTarget);
                }
                return AvailabilityDayCell(day: day, onTap: onDayTapped);
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _MonthHeader extends StatelessWidget {
  const _MonthHeader({
    required this.label,
    required this.onPreviousMonth,
    required this.onNextMonth,
  });

  final String label;
  final VoidCallback onPreviousMonth;
  final VoidCallback onNextMonth;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        IconButton(
          key: const Key('availability-previous-month'),
          onPressed: onPreviousMonth,
          tooltip: AvailabilityStrings.previousMonth,
          color: AppColors.textSecondary,
          icon: const Icon(Icons.chevron_left),
        ),
        Expanded(
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: AppTextStyles.titleSmall(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        IconButton(
          key: const Key('availability-next-month'),
          onPressed: onNextMonth,
          tooltip: AvailabilityStrings.nextMonth,
          color: AppColors.textSecondary,
          icon: const Icon(Icons.chevron_right),
        ),
      ],
    );
  }
}

class _WeekdayHeader extends StatelessWidget {
  const _WeekdayHeader();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (final letter in AvailabilityStrings.weekdayLetters)
          Expanded(child: _WeekdayLetter(letter)),
      ],
    );
  }
}

class _WeekdayLetter extends StatelessWidget {
  const _WeekdayLetter(this.letter);

  final String letter;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Text(
        letter,
        style: AppTextStyles.caption(color: AppColors.textMuted),
      ),
    );
  }
}

/// One tappable day. The painted marker sits inside a 48dp target.
class AvailabilityDayCell extends StatelessWidget {
  const AvailabilityDayCell({
    super.key,
    required this.day,
    required this.onTap,
  });

  final AvailabilityDay day;
  final ValueChanged<DateTime> onTap;

  static const double _markerSize =
      AppDimensions.minTouchTarget - AppDimensions.space12;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: _label,
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: () => onTap(day.date),
          customBorder: const CircleBorder(),
          child: SizedBox(
            height: AppDimensions.minTouchTarget,
            width: double.infinity,
            child: Center(
              child: _DayMarker(day: day, size: _markerSize),
            ),
          ),
        ),
      ),
    );
  }

  String get _label {
    final date = AvailabilityStrings.chipLabel(day.date);
    if (day.isPendingUnavailable) {
      return '$date, ${AvailabilityStrings.selected}';
    }
    if (day.isSavedUnavailable) {
      return '$date, ${AvailabilityStrings.unavailable}';
    }
    if (day.isTripAssigned) {
      return '$date, ${AvailabilityStrings.tripAssigned}';
    }
    if (day.isToday) return '$date, ${AvailabilityStrings.today}';
    return date;
  }
}

class _DayMarker extends StatelessWidget {
  const _DayMarker({required this.day, required this.size});

  final AvailabilityDay day;
  final double size;

  @override
  Widget build(BuildContext context) {
    final showTripDot = day.isTripAssigned && !day.isUnavailable;

    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: _decoration,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            '${day.date.day}',
            style: AppTextStyles.bodyMedium(
              color: _textColor,
              fontWeight: FontWeight.w600,
              height: 1,
            ),
          ),
          if (showTripDot) ...[
            const SizedBox(height: AppDimensions.space2),
            Container(
              width: AppDimensions.space6,
              height: AppDimensions.space6,
              decoration: const BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Color get _textColor {
    if (day.isPendingUnavailable) return AppColors.primary;
    if (day.isSavedUnavailable) return AppColors.error;
    if (day.isPastOrToday && !day.isToday) return AppColors.textMuted;
    return AppColors.textPrimary;
  }

  BoxDecoration? get _decoration {
    // Pending (unsaved) selection — purple ring + soft brand fill.
    if (day.isPendingUnavailable) {
      return BoxDecoration(
        color: AppColors.brandLight,
        shape: BoxShape.circle,
        border: Border.all(
          color: AppColors.primary,
          width: AppDimensions.space2,
        ),
      );
    }
    // Already saved unavailable — soft red fill, no purple ring.
    if (day.isSavedUnavailable) {
      return const BoxDecoration(
        color: AppColors.errorContainer,
        shape: BoxShape.circle,
      );
    }
    if (day.isToday) {
      return BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: AppColors.primary,
          width: AppDimensions.space2,
        ),
      );
    }
    return null;
  }
}
