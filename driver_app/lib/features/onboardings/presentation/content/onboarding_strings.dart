import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Copy shared by every onboarding screen.
class OnboardingStrings {
  OnboardingStrings._();

  static const String uploadAppBarTitle = 'Upload Documents';
  static const String consentAppBarTitle = 'Your consent';
  static const String verificationLabel = 'Verification';
  static const String whyWeNeedThisTitle = 'Why we need this';
  static const String tapToUpload = 'Tap to upload';
  static const String formatNote = 'JPG or PNG · Max 10 MB';
  static const String photoTipsTitle = 'Photo tips';
  static const String encryptionNote = 'Bank-grade 256-bit encryption';
  static const String continueLabel = 'Continue';
  static const String uploadRequiredBeforeContinue =
      'Please upload all required sides of this document before continuing.';
  static const String doneLabel = 'Done';
  static const String optionalLabel = '(optional)';

  static const String cancelLabel = 'Cancel';
  static const String cancelOnboardingTitle = 'Cancel onboarding?';
  static const String cancelOnboardingMessage =
      'Your progress on this device will be cleared and you will return to '
      'sign in. You can continue later by signing in again.';
  static const String cancelKeepGoing = 'Keep going';
  static const String cancelConfirm = 'Yes, cancel';

  static String stepLabel(int step, int total) => 'Step $step of $total';

  // Vehicle capabilities (what the driver can drive)
  static const String vehicleTitle = 'What can you drive?';
  static const String vehicleSubtitle =
      'Select every vehicle type you can drive. If you choose Car, tell us '
      'which fuel and gear options you handle — HireD uses this to match trips.';

  static const String vehicleTypeLabel = 'Vehicle types';
  static const String vehicleTypeHint = 'You can select more than one.';
  static const String fuelTypeLabel = 'Fuel type';
  static const String fuelTypeHint = 'Select electric, fuel, or both.';
  static const String gearTypeLabel = 'Gear type';
  static const String gearTypeHint = 'Select manual, automatic, or both.';
  static const String vehicleNumberLabel = 'Vehicle number';
  static const String vehicleNumberHint = 'KL-07-AB-1234';
  static const String vehicleNumberHelper =
      'As shown on your registration certificate.';
  static const String vehicleModelLabel = 'Vehicle model';
  static const String vehicleModelHint = 'Toyota Innova Crysta';
  static const String vehicleWhyTitle = 'Why do we need this?';
  static const String vehicleWhyMessage =
      'HireD owns the fleet. Knowing what you can drive lets admins assign '
      'the right trips to you.';
  static const String vehicleCapabilitiesRequired =
      'Please select at least one option in every section before continuing.';

  // Operating location (HireD interested regions — FR-302)
  static const String locationTitle = 'Where do you want to drive?';
  static const String locationSubtitle =
      'Pick the HireD office cities where you prefer to work. '
      'Your first selection is your primary area for nearby trips.';
  static const String officeZoneLabel = 'Interested regions';
  static const String officeZoneHint = 'Select one or more cities';
  static const String selectOfficeZoneTitle = 'Select interested regions';
  static const String districtLabel = 'District *';
  static const String districtHint = 'Select your district';
  static const String pincodeLabel = 'Pincode *';
  static const String pincodeHint = '682030';
  static const String pincodeHelper = '6 digits';
  static const String localityLabel = 'Area / locality (optional)';
  static const String localityHint = 'e.g. Kakkanad';
  static const String locationWhyTitle = 'Why do we ask?';
  static const String locationWhyMessage =
      'These are not your home address. They are the HireD office areas where '
      'you prefer to work so admins can assign nearby trips.';
  static const String selectDistrictTitle = 'Select district';
  static const String searchDistrictHint = 'Search district';
  static const String officeZoneRequired =
      'Please select at least one interested region before continuing.';
  static const String officeZonesLoadFailed =
      'Could not load operating locations. Please try again.';
  static String regionsSelectedCount(int count) => '$count regions selected';

  // Home address (FR-302 / FR-303 — permanent + current)
  static const String addressTitle = 'Where do you live?';
  static const String addressSubtitle =
      'Add your permanent address and current address so HireD can verify '
      'your profile.';
  static const String addressWhyWeNeedThis =
      'We collect a basic home address for KYC and driver records. '
      'Landmarks and extra location details are not required.';
  static const String permanentAddressSection = 'Permanent address';
  static const String currentAddressSection = 'Current address';
  static const String sameAsPermanentLabel =
      'My current address is the same as my permanent address';
  static const String houseNameLabel = 'House / flat name';
  static const String houseNameHint = 'e.g. Rose Villa, Flat 2B';
  static const String addressLineLabel = 'Street / area';
  static const String addressLineHint = 'e.g. MG Road, Kakkanad';
  static const String addressDistrictLabel = 'District';
  static const String addressDistrictHint = 'e.g. Ernakulam';
  static const String addressStateLabel = 'State';
  static const String addressStateHint = 'e.g. Kerala';
  static const String addressPinLabel = 'PIN code';
  static const String addressPinHint = '682030';
  static const String addressRequiredBeforeContinue =
      'Please fill every required address field before continuing.';
  static const String addressInvalidPin = 'Enter a valid 6-digit PIN code.';

  // Profile picture
  static const String profilePictureTitle = 'Add a profile photo';
  static const String profilePictureSubtitle =
      'Upload a clear passport-style selfie so HireD can verify your identity.';
  static const String profilePictureTipsTitle = 'Photo tips';
  static const List<String> profilePictureTips = [
    'Face the camera straight on',
    'Use clear, even lighting',
    'Keep your face fully visible',
    'Avoid hats, sunglasses, or filters',
  ];
  static const String profilePictureTapToAdd = 'Tap to add photo';
  static const String profilePictureChange = 'Change photo';
  static const String profilePictureRequired =
      'Please upload a clear selfie before continuing.';
  static const String profilePictureUploadFailed =
      'Could not upload your profile photo. Please try again.';
  static const String profilePictureDefaultInitial = 'D';

  // Image source sheet
  static const String chooseSourceTitle = 'Add photo';
  static const String takePhoto = 'Take a photo';
  static const String chooseFromGallery = 'Choose from gallery';

  // Upload slot
  static const String removeImage = 'Remove image';

  // Document info + consent (shown before the document uploads)
  static const String consentTitle = 'Documents you will need';
  static const String consentSubtitle =
      'Keep these documents ready. You will upload each one in the '
      'next steps, and each upload is saved right away.';
  static const String documentsSharingTitle = 'Documents you will need';
  static const String documentInfoWhyTitle = 'Why we collect these';
  static const String documentInfoWhyBody =
      'HireD uses your documents to verify who you are and that you '
      'are allowed to drive. Only authorised HireD admins can view '
      'them, and they are stored securely.';
  static String documentSidesHint(DocumentType type) {
    switch (type) {
      case DocumentType.drivingLicence:
        return 'Front and back';
      case DocumentType.aadhaar:
        return 'Front and back';
      case DocumentType.pan:
        return 'Front only';
      case DocumentType.policeClearance:
        return 'Certificate photo';
    }
  }

  static const String uploadAndContinueLabel = 'Upload and continue';
  static const String submitForReviewLabel = 'Submit for review';
  static const String privacyPolicyUrl =
      'https://sites.google.com/view/hired-privacy-policy/home';
  static const String documentUploaded = 'Uploaded';
  static const String documentReady = 'Ready';
  static const String documentUploading = 'Uploading…';
  static const String documentUploadFailed = 'Failed';
  static const String documentMissing = 'Missing';
  static const String submitSuccessMessage =
      'Documents submitted for review. We will notify you once verified.';
  static const String usageTitle = 'How HireD uses your documents';
  static const List<String> usageItems = [
    'To verify your identity and eligibility to drive',
    'Only authorised HireD admins can view them',
    'They are stored securely',
    'You can update them anytime from Profile',
  ];
  static const String privacyPolicyLink = 'Read the full Privacy Policy';
  static const String consentCheckbox =
      'I understand how my documents will be used and I agree to share them '
      'with HireD for verification.';
  static const String acceptAndSubmit = 'Accept and submit';

  // Bank / passbook details (payment settlement)
  static const String bankAppBarTitle = 'Bank details';
  static const String bankTitle = 'Payment settlement account';
  static const String bankSubtitle =
      'Add the bank account where HireD should send your trip payouts. '
      'This step is optional — you can also add it later from Profile.';
  static const String bankWhyWeNeedThis =
      'Under India’s DPDP Act, we collect your passbook photo and account '
      'details only to settle your HireD earnings to the right bank account. '
      'We do not use them for any other purpose.';
  static const String bankPassbookLabel = 'Passbook photo';
  static const String bankPassbookHint = 'Clear photo of your bank passbook';
  static const String bankHolderNameLabel = 'Account holder name';
  static const String bankHolderNameHint = 'Name as on the passbook';
  static const String bankAccountNumberLabel = 'Account number';
  static const String bankAccountNumberHint = 'Enter account number';
  static const String bankConfirmAccountNumberLabel = 'Confirm account number';
  static const String bankConfirmAccountNumberHint = 'Re-enter account number';
  static const String bankIfscLabel = 'IFSC code';
  static const String bankIfscHint = 'e.g. SBIN0001234';
  static const String bankContinueLabel = 'Save and continue';
  static const String bankSkipLabel = 'Skip for now';
  static const String bankSkipHint =
      'Bank details are optional. You can add them later from Profile '
      'before your first payout.';
  static const String bankRequiredBeforeContinue =
      'Please upload your passbook and fill every account field.';
  static const String bankAccountMismatch =
      'Account numbers do not match. Please check and try again.';
  static const String bankInvalidAccountNumber =
      'Enter a valid account number (9–18 digits).';
  static const String bankInvalidIfsc =
      'Enter a valid IFSC code (for example SBIN0001234).';
  static const String bankHolderNameRequired =
      'Enter the account holder name as shown on your passbook.';
  static const String bankPassbookImageInvalid =
      'Please choose a clear JPG or PNG passbook photo (max 10 MB).';
  static const String bankSaveSuccessMessage =
      'Bank details saved for payment settlement.';
  static const String bankSaveFailed =
      'Could not save your bank details. Please check and try again.';
  static const String bankPassbookUploadFailed =
      'Could not upload your passbook photo. Please try again.';
  static const String bankNetworkError =
      'No internet connection. Check your network and try again.';
  static const String bankSessionExpired =
      'Your session expired. Please sign in again to continue.';
  static const String bankConflictPendingOnly =
      'Bank details can only be updated while your onboarding is still pending.';
  static const String bankPickFailed =
      'Could not open that photo. Please choose another passbook image.';
  static const List<String> bankPassbookTips = [
    'Show the account number and IFSC clearly',
    'Avoid glare and cropped edges',
    'Use a recent passbook page',
  ];

  static String documentName(DocumentType type) {
    switch (type) {
      case DocumentType.drivingLicence:
        return 'Driving Licence';
      case DocumentType.aadhaar:
        return 'Aadhaar Card';
      case DocumentType.pan:
        return 'PAN Card';
      case DocumentType.policeClearance:
        return 'Police Clearance Certificate';
    }
  }
}
