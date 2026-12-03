import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:material_ui/material_ui.dart';

/// ASSIGNED / ONGOING / CLOSED badge. Cross-fades when the status changes
/// (e.g. right after the trip starts).
class TripStatusBadge extends StatelessWidget {
  const TripStatusBadge({super.key, required this.status});

  final TripStatus status;

  @override
  Widget build(BuildContext context) {
    final (tone, label) = switch (status) {
      TripStatus.assigned => (TripPillTone.warning, 'ASSIGNED'),
      TripStatus.ongoing => (TripPillTone.info, 'ONGOING'),
      TripStatus.closed => (TripPillTone.success, 'CLOSED'),
    };

    return AnimatedSwitcher(
      duration: TripMotion.base,
      transitionBuilder: (child, animation) => FadeTransition(
        opacity: animation,
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.85, end: 1).animate(animation),
          child: child,
        ),
      ),
      child: TripPill(
        key: ValueKey(status),
        label: label,
        tone: tone,
        showDot: true,
        caps: true,
      ),
    );
  }
}
