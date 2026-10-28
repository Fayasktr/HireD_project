import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';

/// One checklist row (document type) built from one or more side slots.
class DriverDocumentGroup {
  const DriverDocumentGroup({
    required this.documentType,
    required this.sides,
  });

  final DriverDocumentType documentType;
  final List<DriverDocument> sides;

  String get displayName => DriverDocument.typeDisplayName(documentType);

  bool get canView => sides.any((d) => d.isViewable);

  /// True when any side is missing or rejected (driver may re-upload).
  bool get canUpdate => sides.any((d) => d.canUpdate);

  bool get needsUrlRefresh =>
      sides.any((d) => d.status != DocumentChecklistStatus.missing && d.isViewUrlExpired());

  /// Worst / most actionable status across sides.
  DocumentChecklistStatus get status {
    if (sides.isEmpty) return DocumentChecklistStatus.missing;
    if (sides.every((d) => d.status == DocumentChecklistStatus.approved)) {
      return DocumentChecklistStatus.approved;
    }
    if (sides.any((d) => d.status == DocumentChecklistStatus.rejected)) {
      return DocumentChecklistStatus.rejected;
    }
    if (sides.any((d) => d.status == DocumentChecklistStatus.pendingReview)) {
      return DocumentChecklistStatus.pendingReview;
    }
    if (sides.any((d) => d.status == DocumentChecklistStatus.reUploaded)) {
      return DocumentChecklistStatus.reUploaded;
    }
    if (sides.any((d) => d.status == DocumentChecklistStatus.uploaded)) {
      return DocumentChecklistStatus.uploaded;
    }
    if (sides.any((d) => d.status == DocumentChecklistStatus.pendingUpload)) {
      return DocumentChecklistStatus.pendingUpload;
    }
    if (sides.every((d) => d.status == DocumentChecklistStatus.missing)) {
      return DocumentChecklistStatus.missing;
    }
    return sides.first.status;
  }

  DateTime? get latestSubmittedAt {
    DateTime? latest;
    for (final side in sides) {
      final at = side.submittedAt;
      if (at == null) continue;
      if (latest == null || at.isAfter(latest)) latest = at;
    }
    return latest;
  }

  DateTime? get latestReviewedAt {
    DateTime? latest;
    for (final side in sides) {
      final at = side.reviewedAt;
      if (at == null) continue;
      if (latest == null || at.isAfter(latest)) latest = at;
    }
    return latest;
  }

  String? get rejectionReason {
    for (final side in sides) {
      final reason = side.rejectionReason;
      if (reason != null && reason.trim().isNotEmpty) return reason.trim();
    }
    return null;
  }

  DriverDocument? get previewSide {
    for (final preferred in [
      DriverDocumentSide.front,
      DriverDocumentSide.single,
      DriverDocumentSide.back,
    ]) {
      for (final side in sides) {
        if (side.side == preferred && side.isViewable) return side;
      }
    }
    for (final side in sides) {
      if (side.isViewable) return side;
    }
    return sides.isEmpty ? null : sides.first;
  }

  /// Groups the six checklist slots into four type rows in display order.
  static List<DriverDocumentGroup> fromDocuments(List<DriverDocument> docs) {
    const order = [
      DriverDocumentType.drivingLicence,
      DriverDocumentType.aadhaar,
      DriverDocumentType.pan,
      DriverDocumentType.pcc,
    ];
    return [
      for (final type in order)
        DriverDocumentGroup(
          documentType: type,
          sides: docs.where((d) => d.documentType == type).toList(growable: false),
        ),
    ];
  }
}
