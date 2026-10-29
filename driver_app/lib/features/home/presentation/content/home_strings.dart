/// Copy for the post-onboarding home / profile shell.
class HomeStrings {
  HomeStrings._();

  static const String homeTab = 'Home';
  static const String profileTab = 'Profile';
  static const String checkStatus = 'Check status';
  static const String viewDocuments = 'View documents';
  static const String updateDocumentsCta = 'Update documents';
  static const String pullToRefresh = 'Pull down to refresh';
  static const String rejectedDocsHeading = 'Rejected documents';
  static const String statusUpdated = 'Status updated';

  static const String timelineSubmitted = 'Documents submitted';
  static const String timelineReview = 'Admin review';
  static const String timelineActivated = 'Account activated';
  static const String timelineReviewHint = 'Usually 1–2 business days';
  static const String timelineActivatedHint = 'Unlock fleet & dispatch';
  static const String timelineRejectedHint = 'Update the documents below';
  static const String inProgressChip = 'In progress';
  static const String rejectedChip = 'Rejected';
  static const String doneChip = 'Done';

  static const String profileTitle = 'Profile';
  static const String accountSection = 'ACCOUNT';
  static const String supportSection = 'SUPPORT';
  static const String personalInfo = 'Personal info';
  static const String documents = 'Documents';
  static const String vehicleDetails = 'Vehicle details';
  static const String helpSupport = 'Help and support';
  static const String privacyConsent = 'Privacy and consent';
  static const String aboutHired = 'About HireD';
  static const String logOut = 'Log out';
  static const String retry = 'Retry';
  static const String goToProfile = 'Go to Profile';
  static const String sessionEscapeGuidance =
      'If you still not able to get into the account, please log out from the profile and try login again';
  static const String driverIdLabel = 'Driver ID';
  static const String comingSoon = 'Coming soon';
  static const String pendingBadge = 'Pending';
  static const String activeBadge = 'Active';

  static const String documentsTitle = 'Driver Documents';
  static const String documentsSubtitle =
      'Track each document HireD uses to verify you.';
  static const String updateDocumentsTitle = 'Update documents';
  static const String updateCta = 'Upload & submit';
  static const String rejectionPrefix = 'Rejection reason: ';

  static String greetingForHour(int hour) {
    if (hour < 12) return 'Good morning,';
    if (hour < 17) return 'Good afternoon,';
    return 'Good evening,';
  }
}
