/// Copy for the Trips (home) tab.
class TripsStrings {
  TripsStrings._();

  static const String tabLabel = 'Trips';
  static const String online = 'Online';
  static const String offline = 'Offline';

  static const String filterAll = 'All';
  static const String filterToday = 'Today';
  static const String filterUpcoming = 'Upcoming';
  static const String filterOngoing = 'Ongoing';
  static const String filterCompleted = 'Completed';

  static const String emptyTitle = 'No trips yet';
  static const String emptySubtitle =
      'When HireD assigns you a trip, it will show up here.';

  static String greetingForHour(int hour) {
    if (hour < 12) return 'Good morning,';
    if (hour < 17) return 'Good afternoon,';
    return 'Good evening,';
  }
}
