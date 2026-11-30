import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_filter.dart';
import 'package:material_ui/material_ui.dart';

/// Empty state for the Trips tab. Copy follows the active [filter] so a
/// filtered-empty list never looks like "you have no trips at all".
class TripsEmptyState extends StatelessWidget {
  const TripsEmptyState({super.key, this.filter = TripFilter.all});

  final TripFilter filter;

  @override
  Widget build(BuildContext context) {
    if (filter == TripFilter.all) {
      return const StateMessageView(
        icon: Icons.directions_car_filled_rounded,
        title: TripsStrings.emptyTitle,
        body: TripsStrings.emptySubtitle,
        illustration: _EmptyIllustration(),
      );
    }

    final (icon, title, body) = switch (filter) {
      TripFilter.today => (
          Icons.today_rounded,
          TripsStrings.emptyTodayTitle,
          TripsStrings.emptyTodayBody,
        ),
      TripFilter.upcoming => (
          Icons.event_available_rounded,
          TripsStrings.emptyUpcomingTitle,
          TripsStrings.emptyUpcomingBody,
        ),
      TripFilter.ongoing => (
          Icons.route_rounded,
          TripsStrings.emptyOngoingTitle,
          TripsStrings.emptyOngoingBody,
        ),
      _ => (
          Icons.history_rounded,
          TripsStrings.emptyCompletedTitle,
          TripsStrings.emptyCompletedBody,
        ),
    };

    return StateMessageView(
      icon: icon,
      tone: StateTone.brand,
      title: title,
      body: body,
    );
  }
}

class _EmptyIllustration extends StatelessWidget {
  const _EmptyIllustration();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.brandLight,
        shape: BoxShape.circle,
      ),
      child: SizedBox.square(
        dimension: 140,
        child: Stack(
          alignment: Alignment.center,
          children: [
            Icon(
              Icons.directions_car_filled_rounded,
              size: 48,
              color: AppColors.primary.withValues(alpha: 0.85),
            ),
            Positioned(
              bottom: 36,
              child: CustomPaint(
                size: const Size(56, 20),
                painter: _RouteArcPainter(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RouteArcPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(4, size.height - 4)
      ..quadraticBezierTo(size.width / 2, 0, size.width - 4, size.height - 4);

    final dashPaint = Paint()
      ..color = AppColors.borderStrong
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round;

    final metrics = path.computeMetrics().first;
    const dash = 4.0;
    const gap = 3.0;
    var distance = 0.0;
    while (distance < metrics.length) {
      final next = (distance + dash).clamp(0.0, metrics.length);
      canvas.drawPath(metrics.extractPath(distance, next), dashPaint);
      distance += dash + gap;
    }

    canvas.drawCircle(
      Offset(4, size.height - 4),
      4,
      Paint()..color = AppColors.success,
    );
    canvas.drawCircle(
      Offset(size.width - 4, size.height - 4),
      4,
      Paint()..color = AppColors.primary,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
