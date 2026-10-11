import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';

/// One checklist row from `GET /driver-onboarding/status`.
class DocumentChecklistItem {
  const DocumentChecklistItem({
    required this.documentType,
    required this.side,
    required this.status,
    this.originalFileName,
    this.submittedAt,
    this.rejectionReason,
  });

  final DriverDocumentType documentType;

  /// `FRONT`, `BACK`, or `SINGLE`.
  final String side;
  final DocumentChecklistStatus status;
  final String? originalFileName;
  final DateTime? submittedAt;
  final String? rejectionReason;

  DocumentType get uiDocumentType {
    switch (documentType) {
      case DriverDocumentType.drivingLicence:
        return DocumentType.drivingLicence;
      case DriverDocumentType.aadhaar:
        return DocumentType.aadhaar;
      case DriverDocumentType.pan:
        return DocumentType.pan;
      case DriverDocumentType.pcc:
        return DocumentType.policeClearance;
    }
  }

  DocumentSide? get uiSide {
    switch (side.toUpperCase()) {
      case 'FRONT':
        return DocumentSide.front;
      case 'BACK':
        return DocumentSide.back;
      default:
        return null;
    }
  }

  String get displayName {
    final base = switch (documentType) {
      DriverDocumentType.drivingLicence => 'Driving Licence',
      DriverDocumentType.aadhaar => 'Aadhaar',
      DriverDocumentType.pan => 'PAN',
      DriverDocumentType.pcc => 'Police Clearance',
    };
    switch (side.toUpperCase()) {
      case 'FRONT':
        return '$base · Front';
      case 'BACK':
        return '$base · Back';
      default:
        return base;
    }
  }

  bool get canUpdate =>
      status == DocumentChecklistStatus.rejected ||
      status == DocumentChecklistStatus.missing;
}
