import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';

/// Copy for the Trips (home) tab and trip flow screens.
class TripsStrings {
  TripsStrings._();

  static const String tabLabel = 'Trips';
  static const String online = 'Online';
  static const String offline = 'Offline';

  static const String offlineOverlayTitle = 'Your status is Offline';
  static const String offlineOverlayBody =
      'This is your duty status, not your internet connection. '
      'Go online to view and interact with your trips.';
  static const String offlineOverlayHint =
      'Tap the Online switch at the top right to mark yourself Online.';

  static const String filterAll = 'All';
  static const String filterToday = 'Today';
  static const String filterUpcoming = 'Upcoming';
  static const String filterOngoing = 'Ongoing';
  static const String filterCompleted = 'Completed';

  static const String emptyTitle = 'No trips yet';
  static const String emptySubtitle =
      'When HireD assigns you a trip, it will show up here.';

  static const String emptyTodayTitle = 'No trips today';
  static const String emptyTodayBody =
      'Nothing is scheduled for today. Pull down to check for new trips.';
  static const String emptyUpcomingTitle = 'No upcoming trips';
  static const String emptyUpcomingBody =
      'Trips assigned for later days will show up here.';
  static const String emptyOngoingTitle = 'No ongoing trip';
  static const String emptyOngoingBody =
      'Start an assigned trip and it will appear here.';
  static const String emptyCompletedTitle = 'Completed trips are in History';
  static const String emptyCompletedBody =
      'Finished trips move to the History tab, along with your payouts.';

  static const String errorTitle = 'Could not load your trips';
  static const String errorBody =
      'Something went wrong on our side. Please try again.';
  static const String errorNoInternetTitle = 'No internet connection';
  static const String errorNoInternetBody =
      'Check your connection and try again.';
  static const String errorUnauthorizedTitle = 'Session expired';
  static const String errorUnauthorizedBody =
      'Please sign in again to see your trips.';
  static const String sessionEscapeGuidance =
      'If you still not able to get into the account, please log out from the profile and try login again';
  static const String goToProfile = 'Go to Profile';
  static const String profileErrorTitle = 'Could not load your profile';
  static const String tryAgain = 'Try again';
  static const String staleBannerMessage =
      'Could not refresh. Showing your last loaded trips.';
  static const String staleBannerRetry = 'Retry';

  static const String currentTrip = 'Current trip';
  static const String todaySection = 'Today';
  static const String upcomingSection = 'Upcoming';

  static const String tripDetailsTitle = 'Trip Details';
  static const String openInMaps = 'Open in Maps';
  static const String startTrip = 'Start trip';
  static const String startUnlockHintPrefix =
      'You can start this trip from 1 hour before ';
  static const String addExpense = 'Add expense';
  static const String closeTrip = 'Close trip';
  static const String verifyOtp = 'Verify OTP';
  static const String raiseConcern = 'Raise a concern';
  static const String reportEmergency = 'Report an emergency';
  static const String concernUnderReview = 'Concern under review';
  static const String concernApproved = 'Concern approved';
  static const String concernRejected = 'Concern rejected';
  static const String concernTypePreTrip = 'Pre-trip';
  static const String concernTypeEmergency = 'Emergency';
  static const String concernDetailsTitle = 'Concern details';
  static const String concernTypeLabelTitle = 'Type';
  static const String concernReasonLabelTitle = 'Reason';
  static const String concernDescriptionLabelTitle = 'Description';
  static const String concernRemarkLabelTitle = 'Review note';
  static const String concernLocationLabelTitle = 'Location';
  static const String concernApprovedAssignedHint =
      'This concern was approved. You cannot start this trip.';
  static const String concernApprovedOngoingHint =
      'This concern was approved. Trip expenses are paused.';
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

  static const String selfieConsentStartTitle = 'Selfie to start trip';
  static const String selfieConsentCloseTitle = 'Selfie to finish trip';
  static const String selfieConsentStartBody =
      'We will take a selfie and your current location so admins can confirm '
      'you started from the correct pickup.';
  static const String selfieConsentCloseBody =
      'We will take a selfie and your current location so admins can confirm '
      'you finished at the correct drop-off.';
  static const String selfieConsentProceed = 'Take selfie';
  static const String selfieConsentCancel = 'Not now';
  static const String closeSelfieUploading = 'Uploading selfie…';
  static const String closeProcessingSubtitle = 'Please keep the app open.';

  // Shared trip-flow labels (details, completion, report).
  static const String pickupLabel = 'PICKUP';
  static const String dropLabel = 'DROP';
  static const String routeTitle = 'Route';
  static const String distanceLabel = 'Distance';
  static const String etaLabel = 'ETA';
  static const String tripInfoTitle = 'Trip info';
  static const String tripTypeLabel = 'Trip type';
  static const String companyLabel = 'Company';
  static const String vehicleNeededLabel = 'Vehicle needed';
  static const String scheduledLabelTitle = 'Scheduled';

  static String entityTypeLabel(TripEntityType type) => switch (type) {
        TripEntityType.b2b => 'B2B',
        TripEntityType.b2c => 'B2C',
      };

  static String categoryLabel(TripCategory category) => switch (category) {
        TripCategory.delivery => 'Delivery',
        TripCategory.returnTrip => 'Return',
        TripCategory.vehicleChange => 'Vehicle change',
        TripCategory.otherWorks => 'Other works',
      };

  static String b2cTypeLabel(TripB2cType type) => switch (type) {
        TripB2cType.oneWay => 'One way',
        TripB2cType.roundTrip => 'Round trip',
      };

  static String tripTypeSummary(Trip trip) {
    final parts = <String>[
      entityTypeLabel(trip.entityType),
      categoryLabel(trip.category),
      if (trip.b2cType != null) b2cTypeLabel(trip.b2cType!),
    ];
    return parts.join(' · ');
  }
  static const String notesOverline = 'NOTES';
  static const String callContact = 'Call contact';
  static const String back = 'Back';
  static const String tripInProgress = 'Trip in progress';
  static const String vehicleChangeInProgress = 'Vehicle exchange in progress';
  static const String stepStarted = 'Started';
  static const String stepHandover = 'Handover';
  static const String stepExpenses = 'Expenses';
  static const String stepCompleted = 'Completed';
  static const String stepLeg1Started = 'V1 start';
  static const String stepLeg1Expenses = 'V1 spend';
  static const String stepLeg1Closed = 'V1 done';
  static const String stepLeg2Started = 'V2 start';
  static const String stepLeg2Expenses = 'V2 spend';
  static const String stepExchangeCompleted = 'Done';
  static String vehicleChangeLegLabel(int legIndex) =>
      'Vehicle $legIndex leg';
  static String startVehicleLeg(int legIndex) => 'Start vehicle $legIndex';
  static String closeVehicleLeg(int legIndex) => 'Close vehicle $legIndex';
  static String expensesForVehicleLeg(int legIndex) =>
      'Log expenses (vehicle $legIndex)';
  static const String stepPhotos = 'Photos';
  static const String stepOdometer = 'Odometer';
  static const String continueLabel = 'Continue';
  static const String startSelfieTitle = 'Start selfie';
  static const String startSelfieSubtitle =
      'Take a clear selfie first. We upload it before vehicle and odometer photos.';
  static const String closeSelfieTitle = 'Closing selfie';
  static const String closeSelfieSubtitle =
      'Take a clear selfie first. We verify it before vehicle and odometer photos.';
  static const String closeVehiclePhotosTitle = 'End vehicle photos';
  static const String closeVehiclePhotosSubtitle =
      'Capture four angles of the vehicle before the end odometer reading.';
  static const String preTripPhotosTitle = 'Pre-trip evidence';
  static const String preTripPhotosSubtitle =
      'Take camera photos only — gallery picks are not accepted.';
  static const String vehiclePhotosTitle = 'Vehicle photos';
  static const String secondaryVehiclePhotosTitle = 'Secondary vehicle photos';
  static const String customChecklistTitle = 'Checklist';
  static const String keyHandoverConfirm = 'I confirm key handover is complete';
  static const String startOdometerTitle = 'Start odometer';
  static const String startOdometerSubtitle =
      'Enter the current odometer reading and photograph the dial.';
  static const String endOdometerTitle = 'End odometer';
  static const String endOdometerSubtitle =
      'Enter the end odometer reading and photograph the dial.';
  static const String odometerReadingLabel = 'Odometer reading (km)';
  static const String odometerPhotoLabel = 'Odometer photo';
  static const String angleFront = 'Front';
  static const String angleBack = 'Back';
  static const String angleLeft = 'Left';
  static const String angleRight = 'Right';
  static const String tapToCapture = 'Tap to capture (camera)';
  static const String photoCaptured = 'Photo captured';
  static const String completePreTripEvidence =
      'Complete all required photos and checklist items first.';
  static const String discrepancyTitle = 'Distance needs an explanation';
  static const String discrepancySubtitle =
      'Your trip was closed, but distance needs ops review. '
      'Please explain what happened (10–1000 characters).';
  static const String driverExplanationLabel = 'Explanation';
  static const String explanationRequired =
      'Add an explanation between 10 and 1000 characters.';
  static const String submitExplanation = 'Submit explanation';
  static const String explanationSubmitted =
      'Explanation submitted. Payout stays on hold for review.';
  static const String closingTripTitle = 'Closing your trip…';
  static const String submittingExplanationTitle = 'Submitting explanation…';
  static const String startedPrefix = 'Started';
  static const String closedPrefix = 'Closed';
  static const String noTime = '—';
  static const String closedBadge = 'CLOSED';
  static const String creditedBadge = 'CREDITED';
  static const String payoutTitle = 'Payout';
  static const String creditedToWallet = 'Credited to your wallet';
  static const String newBalanceLabel = 'New wallet balance';
  static const String expensesTitle = 'Expenses';
  static const String noExpensesOnTrip = 'No expenses on this trip';
  static const String noExpensesLogged = 'No expenses logged';
  static const String expensesTotalLabel = 'Total';
  static const String durationLabel = 'Duration';
  static const String tripIdLabel = 'Trip ID';
  static const String closeSelfieUploadFailed =
      'Could not upload your selfie. Please try again.';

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
  static const String payoutHeldTitle = 'Payout on hold';
  static const String payoutHeldBadge = 'Pending review';
  static const String payoutHeldSubtitle =
      'One or more legs need admin review before wallet credit.';
  static const String endOdometerUnchangedError =
      'End odometer matches start, but this trip has a planned distance. Check the reading.';
  static const String endOdometerBelowStartError =
      'End odometer cannot be less than the start reading.';
  static String endOdometerFarFromPlanError({
    required double odometerKm,
    required double plannedKm,
  }) =>
      'Odometer distance (${odometerKm.toStringAsFixed(1)} km) is far from the planned '
      '${plannedKm.toStringAsFixed(1)} km. Check the reading before closing.';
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

  static String otpSubtitleFor(Trip trip) {
    final label = TripOtpResolution.labelFor(trip);
    if (label == null) return 'Enter the OTP to finish this trip.';
    return 'Enter the $label shared for this trip.';
  }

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

  static String concernTypeLabel(String apiType) {
    switch (apiType.toUpperCase()) {
      case 'EMERGENCY':
        return concernTypeEmergency;
      case 'PRE_TRIP':
      default:
        return concernTypePreTrip;
    }
  }

  static String concernReasonLabel(String apiReason) {
    switch (apiReason.toUpperCase()) {
      case 'SCHEDULE_CONFLICT':
        return 'Schedule Conflict';
      case 'FAMILY_EMERGENCY':
        return 'Family Emergency';
      case 'VEHICLE_ISSUE':
        return 'Vehicle Issue';
      case 'UNABLE_TO_REACH_PICKUP':
        return 'Unable To Reach Pickup';
      case 'ACCIDENT':
        return 'Accident';
      case 'FLAT_TIRE':
        return 'Flat Tire';
      case 'VEHICLE_BREAKDOWN':
        return 'Vehicle Breakdown';
      case 'MEDICAL_EMERGENCY':
        return 'Medical Emergency';
      case 'POLICE_ISSUE':
        return 'Police Issue';
      case 'OTHER':
        return 'Other';
      default:
        return apiReason.replaceAll('_', ' ');
    }
  }
}
