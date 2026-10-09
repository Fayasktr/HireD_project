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

  static String stepLabel(int step, int total) => 'Step $step of $total';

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
