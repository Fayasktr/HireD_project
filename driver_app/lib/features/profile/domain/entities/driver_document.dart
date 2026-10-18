import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';

/// One document slot from `GET /driver/me/documents` (or by type).
///
/// The list endpoint always returns six slots; missing uploads use
/// [DocumentChecklistStatus.missing] with null metadata and null [viewUrl].
class DriverDocument {
  const DriverDocument({
    required this.documentType,
    required this.side,
    required this.status,
    this.originalFileName,
    this.contentType,
    this.sizeBytes,
    this.submittedAt,
    this.reviewedAt,
    this.rejectionReason,
    this.viewUrl,
    this.viewUrlExpiresAt,
  });

  final DriverDocumentType documentType;
  final DriverDocumentSide side;
  final DocumentChecklistStatus status;
  final String? originalFileName;
  final String? contentType;
  final int? sizeBytes;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  final String? rejectionReason;

  /// Fresh short-lived signed URL; null only for [DocumentChecklistStatus.missing].
  final String? viewUrl;
  final DateTime? viewUrlExpiresAt;

  bool get canUpdate =>
      status == DocumentChecklistStatus.rejected ||
      status == DocumentChecklistStatus.missing;

  String get displayName {
    final base = switch (documentType) {
      DriverDocumentType.drivingLicence => 'Driving Licence',
      DriverDocumentType.aadhaar => 'Aadhaar',
      DriverDocumentType.pan => 'PAN',
      DriverDocumentType.pcc => 'Police Clearance',
    };
    return switch (side) {
      DriverDocumentSide.front => '$base · Front',
      DriverDocumentSide.back => '$base · Back',
      DriverDocumentSide.single => base,
    };
  }
}
