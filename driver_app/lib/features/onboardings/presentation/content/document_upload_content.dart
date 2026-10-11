import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';

/// Copy and imagery that differ between the document upload steps.
class DocumentUploadContent {
  const DocumentUploadContent({
    required this.heroIcon,
    required this.title,
    required this.subtitle,
    required this.whyWeNeedThis,
    required this.slotLabels,
    required this.tips,
    this.showEncryptionBanner = false,
    this.encryptionTag,
    this.continueLabel = OnboardingStrings.continueLabel,
  });

  final String heroIcon;
  final String title;
  final String subtitle;
  final String whyWeNeedThis;

  /// Label shown inside the upload slot for each side of the document.
  final Map<DocumentSide, String> slotLabels;
  final List<String> tips;
  final bool showEncryptionBanner;

  /// Optional badge shown at the end of the encryption banner.
  final String? encryptionTag;
  final String continueLabel;

  static const _frontBackLabels = {
    DocumentSide.front: 'Front side',
    DocumentSide.back: 'Back side',
  };

  static DocumentUploadContent of(DocumentType type) {
    switch (type) {
      case DocumentType.drivingLicence:
        return const DocumentUploadContent(
          heroIcon: AppAssets.idCard,
          title: 'Upload your Driving Licence',
          subtitle: 'Add clear photos of the front and back.',
          whyWeNeedThis:
              'HireD checks your licence to confirm you are allowed to drive '
              'and to match you with suitable trips. Only authorised HireD '
              'admins can view it.',
          slotLabels: _frontBackLabels,
          tips: [
            'All four corners are visible',
            'Text is sharp and easy to read',
            'No glare or shadows',
          ],
        );
      case DocumentType.aadhaar:
        return const DocumentUploadContent(
          heroIcon: AppAssets.shieldCheck,
          title: 'Upload your Aadhaar Card',
          subtitle: 'Add clear photos of the front and back.',
          whyWeNeedThis:
              'Your Aadhaar card helps HireD confirm your identity and '
              'address. Only authorised HireD admins can view it.',
          slotLabels: _frontBackLabels,
          tips: [
            'All four corners are visible',
            'Name and number are easy to read',
            'No glare or shadows',
          ],
          showEncryptionBanner: true,
          encryptionTag: 'UIDAI Compliant',
        );
      case DocumentType.pan:
        return const DocumentUploadContent(
          heroIcon: AppAssets.idCard,
          title: 'Upload your PAN Card',
          subtitle: 'Add a clear photo of the front.',
          whyWeNeedThis:
              'Your PAN is needed for payout and tax records. Only '
              'authorised HireD admins can view it.',
          slotLabels: {DocumentSide.front: 'PAN card (front)'},
          tips: [
            'All four corners are visible',
            'PAN number is easy to read',
            'No glare or shadows',
          ],
          showEncryptionBanner: true,
        );
      case DocumentType.policeClearance:
        return const DocumentUploadContent(
          heroIcon: AppAssets.shieldCheck,
          title: 'Upload your Police Clearance Certificate',
          subtitle: 'Upload the photo or PDF of your certificate.',
          whyWeNeedThis:
              'A police clearance certificate helps HireD and partner '
              'companies trust the drivers on their trips. Only authorised '
              'HireD admins can view it.',
          slotLabels: {DocumentSide.front: 'Certificate (photo or PDF)'},
          tips: [
            'The certificate is recent',
            'Your name is clearly visible',
            'All pages are included',
          ],
          continueLabel: 'Review and continue',
        );
    }
  }
}
