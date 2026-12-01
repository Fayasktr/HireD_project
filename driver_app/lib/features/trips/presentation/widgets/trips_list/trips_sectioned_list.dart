import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_list_sections.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_section_title.dart';
import 'package:material_ui/material_ui.dart';

/// Pull-to-refresh list of trips grouped into Current / Today / Upcoming.
///
/// Pure layout: card content and actions come from [cardBuilder], so this
/// widget knows nothing about navigation or controllers.
class TripsSectionedList extends StatelessWidget {
  const TripsSectionedList({
    super.key,
    required this.sections,
    required this.cardBuilder,
    required this.onRefresh,
  });

  final TripListSections sections;
  final Widget Function(Trip trip) cardBuilder;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    var index = 0;
    final children = <Widget>[];

    void addSection(String id, String label, List<Trip> trips, {bool live = false}) {
      if (trips.isEmpty) return;
      children.add(
        KeyedSubtree(
          key: ValueKey('section-$id'),
          child: FadeSlideIn(
            index: index,
            dy: 8,
            child: TripsSectionTitle(
              label,
              count: trips.length > 1 ? trips.length : null,
              live: live,
            ),
          ),
        ),
      );
      for (final trip in trips) {
        children.add(
          KeyedSubtree(
            key: ValueKey('trip-${trip.id}'),
            child: FadeSlideIn(
              index: ++index,
              child: Padding(
                padding: const EdgeInsets.only(bottom: AppDimensions.space12),
                child: cardBuilder(trip),
              ),
            ),
          ),
        );
      }
    }

    addSection('ongoing', TripsStrings.currentTrip, sections.ongoing, live: true);
    addSection('today', TripsStrings.todaySection, sections.today);
    addSection('upcoming', TripsStrings.upcomingSection, sections.upcoming);

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          0,
          AppDimensions.screenPaddingH,
          AppDimensions.space24,
        ),
        children: children,
      ),
    );
  }
}
