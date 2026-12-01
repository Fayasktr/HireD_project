/// Copy for Profile tab and detail screens.
class ProfileStrings {
  ProfileStrings._();

  static const String screenTitle = 'Profile';
  static const String brandTitle = 'HireD';
  static const String onlineBadge = 'Online';
  static const String offlineBadge = 'Offline';
  static const String activeBadge = 'Active';
  static const String pendingBadge = 'Pending';
  static const String driverIdLabel = 'Driver ID';
  static const String driverTypeLabel = 'Driver type';
  static const String driverTypeSalaried = 'Salaried';
  static const String driverTypeCommission = 'Commission';
  static const String driverTypeOutsourced = 'Outsourced';
  static const String editProfilePhoto = 'Edit profile photo';
  static const String profilePhotoUpdated = 'Profile photo updated';
  static const String profilePhotoUpdateFailed =
      'Could not update your profile photo. Please try again.';

  static const String accountSection = 'ACCOUNT';
  static const String supportSection = 'SUPPORT';
  static const String personalInformation = 'Personal information';
  static const String documents = 'Documents';
  static const String vehicleDetails = 'Vehicle details';
  static const String vehicleDetailsAndLocation =
      'Vehicle details and operational location';
  static const String bankDetails = 'Bank details';
  static const String residentialAddress = 'Residential address';
  static const String addressTitle = 'Address';
  static const String addressUpdated = 'Address updated';
  static const String addressNotFoundTitle = 'Address not found';
  static const String addressNotFoundBody =
      'No residential address is saved for this account yet.';
  static const String profileReadOnlyWhileReview =
      'These details are read-only while your account is under review.';
  static const String editCta = 'Edit';
  static const String cancelCta = 'Cancel';
  static const String saveCta = 'Save';
  static const String helpSupport = 'Help and support';
  static const String privacyConsent = 'Privacy and consent';
  static const String aboutHired = 'About HireD';
  static const String logOut = 'Log out';
  static const String aboutVersion = 'v1.0.0';
  static const String backTooltip = 'Back';
  static const String aboutTagline = 'Driver partner app';
  static const String aboutMissionOverline = 'WHAT WE DO';
  static const String aboutMissionBody =
      'HireD matches verified drivers with corporate trips — logistics, scheduled runs, and urgent deliveries — with clear earnings and support.';
  static const String aboutPillarsOverline = 'FOR DRIVERS';
  static const String aboutPillarVerifiedTitle = 'Verified trips';
  static const String aboutPillarVerifiedBody =
      'OTP handovers and trip monitoring so every job is accounted for.';
  static const String aboutPillarPayoutsTitle = 'Clear payouts';
  static const String aboutPillarPayoutsBody =
      'Wallet credits and expense reimbursements to your registered bank account.';
  static const String aboutPillarSupportTitle = 'Real support';
  static const String aboutPillarSupportBody =
      'Call or message HireD when a trip goes wrong or you need help.';
  static const String aboutCopyright =
      '© 2026 HireD Logistics Technologies Pvt. Ltd.';
  static const String aboutRights = 'All rights reserved';
  static const String comingSoon = 'Coming soon';

  static String documentsUploadedTrailing(int uploaded, int total) =>
      '$uploaded of $total uploaded';

  static const String personalInfoTitle = 'Personal info';
  static const String personalInfoAccountDetails = 'Account details';
  static const String personalInfoSecurity = 'Security';
  static const String labelPassword = 'Password';
  static const String passwordMasked = '••••••••';
  static const String changePassword = 'Change password';
  static const String editPhoneTitle = 'Update phone';
  static const String editEmailTitle = 'Update email';
  static const String editPhoneSubtitle =
      'We will send an OTP to verify your new number.';
  static const String editEmailSubtitle =
      'We will send an OTP to verify your new email.';
  static const String sendOtpCta = 'Send OTP';
  static const String phoneUnchanged =
      'Enter a different phone number to update.';
  static const String emailUnchanged = 'Enter a different email to update.';
  static const String emailUnverifiedBadge = 'Unverified';
  static const String emailVerifiedBadge = 'Verified';
  static const String verifyEmailCta = 'Verify';
  static const String verifyEmailDialogTitle = 'Verify email';
  static String verifyEmailDialogBody(String email) =>
      'We will send a one-time code to $email. '
      'Choose Change if you want to use a different address first.';
  static const String verifyEmailSendCta = 'Send OTP';
  static const String verifyEmailChangeCta = 'Change';
  static const String emailVerifiedSuccess = 'Email verified successfully';
  static const String otpSendFailed =
      'Could not send the OTP. Please try again.';
  static const String otpVerifyFailed =
      'Could not verify the OTP. Check the code and try again.';
  static const String changePasswordTitle = 'Change password';
  static const String changePasswordSubtitle =
      'Enter your current password, then choose a new one.';
  static const String labelCurrentPassword = 'Current password';
  static const String labelNewPassword = 'New password';
  static const String labelConfirmNewPassword = 'Confirm new password';
  static const String saveNewPasswordCta = 'Update password';
  static const String forgotPasswordLink = 'Forgot password?';
  static const String passwordChanged = 'Password updated successfully';
  static const String passwordChangeFailed =
      'Could not update your password. Please try again.';
  static const String passwordMismatch =
      'New passwords do not match. Please check and try again.';
  static const String currentPasswordRequired = 'Current password is required';
  static const String currentPasswordIncorrect =
      'Current password is incorrect';
  static const String phoneUpdated = 'Phone number updated';
  static const String emailUpdated = 'Email updated';
  static const String phoneUpdateFailed =
      'Could not update your phone number. Please try again.';
  static const String emailUpdateFailed =
      'Could not update your email. Please try again.';
  static const String statusActive = 'Active';
  static const String statusPendingOnboarding = 'Pending onboarding';
  static const String statusPendingReview = 'Pending review';
  static const String statusSuspended = 'Suspended';
  static const String statusUnknown = 'Unknown';
  static const String vehicleDetailsTitle = 'Vehicle details';
  static const String vehicleSaveCta = 'Save changes';
  static const String vehicleCapabilitiesUpdated =
      'Vehicle details updated successfully';
  static const String operatingRegionsLoadFailed =
      'Could not load operating locations. Please try again.';
  static const String operatingRegionUnset = 'Not set';
  static const String bankDetailsTitle = 'Bank details';
  static const String bankDetailsSubtitle = 'Your payout account details';
  static const String bankInfoBanner =
      'Your earnings will be transferred to this account. Make sure the details are correct and up to date.';
  static const String bankVerificationStatusLabel = 'Verification status';
  static const String bankStatusPendingReview = 'Pending review';
  static const String bankStatusUnderReview = 'Under review';
  static const String bankStatusApproved = 'Verified';
  static const String bankStatusRejected = 'Rejected';
  static const String bankStatusUnknown = 'Status unavailable';
  static const String bankSectionAccountDetails = 'Account details';
  static const String bankSectionPassbookPhoto = 'Passbook photo';
  static const String bankPassbookUploadedBadge = 'Uploaded';
  static const String bankViewPassbookCta = 'View';
  static const String bankUpdateCta = 'Update passbook details';
  static const String bankSubmitUpdateCta = 'Submit for review';
  static const String bankRejectionReasonTitle = 'Reason for rejection';
  static const String bankFieldRejectedHint = 'Please update this field';
  static const String documentsTitle = 'Documents List';
  static const String documentsSubtitle =
      'Keep your documents up to date. Updated documents may be reviewed by HireD.';
  static const String documentsViewCta = 'View';
  static const String documentsUpdateCta = 'Update';
  static const String documentsVerificationStatus = 'Verification Status';
  static String documentsActiveCount(int approved, int total) =>
      '$approved / $total Active';
  static const String documentsSecureFooter =
      'Encrypted & securely stored according to Transport Regulatory Standards.';
  static const String viewDocumentTitle = 'View Document';
  static const String updateDocumentTitle = 'Update Document';
  static String viewDocumentHeading(String name) => 'View $name';
  static String updateDocumentHeading(String name) => 'Update $name';
  static String viewDocumentHint(String name) =>
      'Ensure all details on your $name are clearly legible.';
  static String updateDocumentHint(String name) =>
      'Upload a clear photo of your $name. Rejected sides must be replaced before saving.';
  static const String documentFrontSide = 'Front side';
  static const String documentBackSide = 'Back side';
  static const String documentSingleSide = 'Document';
  static const String documentViewFront = 'View front';
  static const String documentViewBack = 'View back';
  static const String documentViewFile = 'View document';
  static const String documentReplaceFront = 'Replace front';
  static const String documentReplaceBack = 'Replace back';
  static const String documentReplaceFile = 'Replace document';
  static const String documentUploadCta = 'Upload photo';
  static const String documentSubmitUpdateCta = 'Submit for review';
  static const String documentUpdateSuccess =
      'Document sent successfully. Waiting for admin verification.';
  static const String documentUpdatePickRequired =
      'Add a photo for each rejected or missing side before submitting.';
  static const String documentImageLoadFailed =
      'Could not load this document. Pull to refresh or try again.';
  static const String documentOpenExternal = 'Open file';
  static const String documentMissingHint = 'Not uploaded yet';
  static const String documentEmptyPlaceholder = 'No image yet';
  static const String documentRejectionReasonTitle = 'Reason for rejection';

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
  static const String bankNotFoundTitle = 'Bank details not found';
  static const String bankNotFoundBody =
      'You have not saved a payout bank account yet.';

  static const String notProvided = 'Not provided';
  static const String passbookImageUnavailable =
      'Passbook photo could not be loaded.';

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

  static const String labelAccountHolder = 'Account holder name';
  static const String labelAccountNumber = 'Account number';
  static const String labelConfirmAccountNumber = 'Confirm account number';
  static const String labelIfsc = 'IFSC code';
  static const String labelPassbookImage = 'Passbook image';
  static const String labelPassbookPhoto = 'Passbook photo';
  static const String labelCurrentAccount = 'Current account';

  static const String bankHolderHint = 'Name as on the passbook';
  static const String bankAccountHint = 'Enter full account number to update';
  static const String bankConfirmAccountHint = 'Re-enter account number';
  static const String bankIfscHint = 'e.g. SBIN0001234';
  static const String bankAccountReenterNote =
      'For your security the full account number is never shown. '
      'Re-enter it to save changes.';
  static const String bankSaveAccountLabel = 'Save account details';
  static const String bankSavePassbookLabel = 'Save passbook photo';
  static const String bankChangePassbookLabel = 'Change passbook photo';
  static const String bankPassbookUpdateSoon =
      'Passbook photo update will be available shortly. '
      'You can still change and preview a new photo here.';
  static const String bankAccountMismatch =
      'Account numbers do not match. Please check and try again.';
  static const String bankRequiredBeforeSave =
      'Please fill every rejected account field before saving.';
  static const String bankSaveSuccess =
      'Bank details submitted for review.';
  static const String bankSaveFailed =
      'Could not update your bank details. Please check and try again.';

  static const String sectionVehicle = 'Vehicle';
  static const String sectionLocation = 'Preferred location';
  static const String sectionPayoutAccount = 'Payout account';
  static const String sectionPassbook = 'Passbook';
}
