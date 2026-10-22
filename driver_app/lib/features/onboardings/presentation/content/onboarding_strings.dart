import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Copy shared by every onboarding screen.
class OnboardingStrings {
  OnboardingStrings._();

  static const String uploadAppBarTitle = 'Upload Documents';
  static const String consentAppBarTitle = 'Your consent';
  static const String verificationLabel = 'Verification';
  static const String whyWeNeedThisTitle = 'Why we need this';
  static const String tapToUpload = 'Tap to upload';
  static const String formatNote = 'JPG, PNG or PDF · Max 10 MB';
  static const String photoTipsTitle = 'Photo tips';
  static const String encryptionNote = 'Bank-grade 256-bit encryption';
  static const String continueLabel = 'Continue';
  static const String uploadRequiredBeforeContinue =
      'Please upload all required sides of this document before continuing.';
  static const String doneLabel = 'Done';
  static const String optionalLabel = '(optional)';

  static String stepLabel(int step, int total) => 'Step $step of $total';

  // Vehicle details
  static const String vehicleTitle = 'Your vehicle';
  static const String vehicleSubtitle =
      'Tell us which vehicle you drive so HireD can assign suitable trips.';
  static const String vehicleTypeLabel = 'Vehicle type';
  static const String vehicleNumberLabel = 'Vehicle number';
  static const String vehicleNumberHint = 'KL-07-AB-1234';
  static const String vehicleNumberHelper =
      'As shown on your registration certificate.';
  static const String vehicleModelLabel = 'Vehicle model';
  static const String vehicleModelHint = 'Toyota Innova Crysta';
  static const String vehicleWhyTitle = 'Why do we need this?';
  static const String vehicleWhyMessage =
      'Vehicle information helps administrators assign suitable trips to the '
      'correct drivers.';

  // Operating location
  static const String locationTitle = 'Where do you want to drive?';
  static const String locationSubtitle =
      'Tell us your preferred area. HireD uses it to assign trips near you.';
  static const String districtLabel = 'District *';
  static const String districtHint = 'Select your district';
  static const String pincodeLabel = 'Pincode *';
  static const String pincodeHint = '682030';
  static const String pincodeHelper = '6 digits';
  static const String localityLabel = 'Area / locality (optional)';
  static const String localityHint = 'e.g. Kakkanad';
  static const String locationWhyTitle = 'Why do we ask?';
  static const String locationWhyMessage =
      'This is not your home address. It is the area where you prefer to work. '
      'HireD admins use it to assign nearby trips.';
  static const String selectDistrictTitle = 'Select district';
  static const String searchDistrictHint = 'Search district';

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

  // Consent
  static const String consentTitle = 'Before we submit';
  static const String consentSubtitle =
      'Please review how HireD will use your documents.';
  static const String documentsSharingTitle = 'Documents you are sharing';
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
