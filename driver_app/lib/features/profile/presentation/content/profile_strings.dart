/// Copy for Profile tab and detail screens.
class ProfileStrings {
  ProfileStrings._();

  static const String screenTitle = 'Profile';
  static const String onlineBadge = 'Online';
  static const String activeBadge = 'Active';
  static const String pendingBadge = 'Pending';
  static const String driverIdLabel = 'Driver ID';

  static const String accountSection = 'ACCOUNT';
  static const String supportSection = 'SUPPORT';
  static const String personalInformation = 'Personal information';
  static const String documents = 'Documents';
  static const String vehicleDetails = 'Vehicle details';
  static const String helpSupport = 'Help and support';
  static const String privacyConsent = 'Privacy and consent';
  static const String aboutHired = 'About HireD';
  static const String logOut = 'Log out';
  static const String aboutVersion = 'v1.0.0';
  static const String comingSoon = 'Coming soon';

  static String documentsUploadedTrailing(int uploaded, int total) =>
      '$uploaded of $total uploaded';

  static const String personalInfoTitle = 'Personal info';
  static const String vehicleDetailsTitle = 'Vehicle details';
  static const String documentsTitle = 'Driver Documents';
  static const String documentsSubtitle =
      'Track each document HireD uses to verify you.';

  static const String loadingLabel = 'Loading';
  static const String retry = 'Try again';
  static const String pullToRefresh = 'Pull down to refresh';

  static const String errorNoInternetTitle = 'No internet connection';
  static const String errorNoInternetBody =
      'Check your connection and try again.';
  static const String errorTitle = 'Something went wrong';
  static const String errorBody = 'We could not load this page. Try again.';
  static const String unauthorizedTitle = 'Session expired';
  static const String unauthorizedBody = 'Please sign in again to continue.';
  static const String notFoundTitle = 'Profile not found';
  static const String notFoundBody =
      'This driver profile is no longer available.';

  static const String notProvided = 'Not provided';

  static const String labelFullName = 'Full name';
  static const String labelDriverCode = 'Driver ID';
  static const String labelEmail = 'Email';
  static const String labelPhone = 'Phone';
  static const String labelStatus = 'Status';
  static const String labelMemberSince = 'Member since';

  static const String labelVehicleType = 'Vehicle type';
  static const String labelVehicleNumber = 'Vehicle number';
  static const String labelVehicleModel = 'Vehicle model';
  static const String labelDistrict = 'District';
  static const String labelPincode = 'Pincode';
  static const String labelLocality = 'Locality';

  static const String sectionVehicle = 'Vehicle';
  static const String sectionLocation = 'Preferred location';
}
