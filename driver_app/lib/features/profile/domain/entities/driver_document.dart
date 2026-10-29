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

  /// True when this slot has a stored file the driver can open.
  bool get isViewable =>
      status != DocumentChecklistStatus.missing &&
      viewUrl != null &&
      viewUrl!.trim().isNotEmpty;

  bool get isImage {
    final type = contentType?.toLowerCase() ?? '';
    if (type.startsWith('image/')) return true;
    final name = originalFileName?.toLowerCase() ?? '';
    return name.endsWith('.jpg') ||
        name.endsWith('.jpeg') ||
        name.endsWith('.png') ||
        name.endsWith('.webp') ||
        name.endsWith('.heic');
  }

  /// True when a present signed URL is past [viewUrlExpiresAt].
  bool isViewUrlExpired([DateTime? now]) {
    if (status == DocumentChecklistStatus.missing) return false;
    final url = viewUrl?.trim();
    if (url == null || url.isEmpty) return false;
    final expires = viewUrlExpiresAt;
    if (expires == null) return false;
    final clock = (now ?? DateTime.now()).toUtc();
    return !clock.isBefore(expires.toUtc());
  }

  String get displayName {
    final base = typeDisplayName(documentType);
    return switch (side) {
      DriverDocumentSide.front => '$base · Front',
      DriverDocumentSide.back => '$base · Back',
      DriverDocumentSide.single => base,
    };
  }

  static String typeDisplayName(DriverDocumentType type) {
    return switch (type) {
      DriverDocumentType.drivingLicence => 'Driving Licence',
      DriverDocumentType.aadhaar => 'Aadhaar Card',
      DriverDocumentType.pan => 'PAN Card',
      DriverDocumentType.pcc => 'Police Clearance',
    };
  }
}
