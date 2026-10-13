import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// API enum values for `POST /driver-onboarding/documents/{type}/...`.
enum DriverDocumentType {
  pcc('PCC'),
  pan('PAN'),
  aadhaar('AADHAAR'),
  drivingLicence('DRIVING_LICENCE');

  const DriverDocumentType(this.apiValue);

  /// Path segment used in onboarding document endpoints.
  final String apiValue;

  /// Maps the UI [DocumentType] to the API enum.
  static DriverDocumentType fromDocumentType(DocumentType type) {
    switch (type) {
      case DocumentType.drivingLicence:
        return DriverDocumentType.drivingLicence;
      case DocumentType.aadhaar:
        return DriverDocumentType.aadhaar;
      case DocumentType.pan:
        return DriverDocumentType.pan;
      case DocumentType.policeClearance:
        return DriverDocumentType.pcc;
    }
  }
}
