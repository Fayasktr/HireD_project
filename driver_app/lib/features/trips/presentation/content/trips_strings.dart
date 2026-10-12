import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';

/// Copy for the Trips (home) tab and trip flow screens.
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

  static const String currentTrip = 'Current trip';
  static const String todaySection = 'Today';
  static const String upcomingSection = 'Upcoming';

  static const String tripDetailsTitle = 'Trip Details';
  static const String openInMaps = 'Open in Maps';
  static const String startTrip = 'Start trip';
  static const String addExpense = 'Add expense';
  static const String closeTrip = 'Close trip';
  static const String raiseConcern = 'Raise a concern';
  static const String reportEmergency = 'Report an emergency';
  static const String tripStarted = 'Trip started';
  static const String mapsLaunchFailed = 'Could not open Google Maps.';
  static const String dialFailed = 'Could not open the phone dialer.';

  static const String selfieTitle = 'Check your selfie';
  static const String useThisPhoto = 'Use this photo';
  static const String retake = 'Retake';
  static const String selfieTip1 = 'Your face is clearly visible';
  static const String selfieTip2 = 'The photo is not blurry';
  static const String selfieDisclaimer =
      'HireD admins may review this photo to confirm who is driving.';

  static const String startingTripTitle = 'Starting your trip...';
  static const String startingTripSubtitle = 'This only takes a moment.';
  static const String selfieUploaded = 'Selfie uploaded';
  static const String checkingLocation = 'Checking your location';
  static const String startingTripStep = 'Starting trip';
  static const String done = 'Done';
  static const String inProgress = 'In progress';
  static const String pending = 'Pending';

  static const String tripCompletedTitle = 'Trip completed!';
  static const String otpVerified = 'OTP verified successfully';
  static const String yourPayout = 'Your payout';
  static const String addedToWallet = 'Added to your wallet';
  static const String viewTripReport = 'View trip report';
  static const String backToTrips = 'Back to trips';
  static const String tripReportTitle = 'Trip Report';

  static const String logExpensesFirst =
      'Log your expenses first to close the trip.';
  static const String expensesLoggedPrefix = 'Expenses logged:';
  static const String cannotMakeTrip = 'Cannot make this trip?';
  static const String emergencyPrefix = 'Emergency?';
  static const String concernSubmitted = 'Concern submitted for review';
  static const String emergencyReported = 'Emergency reported to admin';

  static const List<(String, ConcernReason)> concernOptions = [
    ('Schedule Conflict', ConcernReason.scheduleConflict),
    ('Family Emergency', ConcernReason.familyEmergency),
    ('Vehicle Issue', ConcernReason.vehicleIssue),
    ('Unable To Reach Pickup Location', ConcernReason.unableToReachPickup),
    ('Other', ConcernReason.other),
  ];

  static const List<(String, EmergencyCategory)> emergencyOptions = [
    ('Accident', EmergencyCategory.accident),
    ('Flat Tire', EmergencyCategory.flatTire),
    ('Vehicle Breakdown', EmergencyCategory.vehicleBreakdown),
    ('Medical Emergency', EmergencyCategory.medicalEmergency),
    ('Police Issue', EmergencyCategory.policeIssue),
    ('Other', EmergencyCategory.other),
  ];

  static String greetingForHour(int hour) {
    if (hour < 12) return 'Good morning,';
    if (hour < 17) return 'Good afternoon,';
    return 'Good evening,';
  }

  static String tripCodeLabel(String code) => 'Trip #$code';

  static String statusLabel(String status) {
    switch (status) {
      case 'assigned':
      case 'assignedStartLocked':
        return 'ASSIGNED';
      case 'ongoing':
      case 'ongoingExpensesLogged':
        return 'ONGOING';
      case 'closePending':
        return 'PENDING';
      case 'closed':
        return 'CLOSED';
      default:
        return status.toUpperCase();
    }
  }
}
