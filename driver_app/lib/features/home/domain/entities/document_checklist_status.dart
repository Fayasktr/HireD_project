/// Status of one side of a document in the onboarding checklist.
enum DocumentChecklistStatus {
  missing,
  pendingUpload,
  uploaded,
  reUploaded,
  pendingReview,
  approved,
  rejected;

  static DocumentChecklistStatus fromApi(String value) {
    switch (value.toUpperCase()) {
      case 'MISSING':
        return DocumentChecklistStatus.missing;
      case 'PENDING_UPLOAD':
        return DocumentChecklistStatus.pendingUpload;
      case 'UPLOADED':
        return DocumentChecklistStatus.uploaded;
      case 'RE_UPLOADED':
        return DocumentChecklistStatus.reUploaded;
      case 'PENDING_REVIEW':
        return DocumentChecklistStatus.pendingReview;
      case 'APPROVED':
        return DocumentChecklistStatus.approved;
      case 'REJECTED':
        return DocumentChecklistStatus.rejected;
      default:
        return DocumentChecklistStatus.missing;
    }
  }

  /// Human-readable status for UI (maps API enum → friendly copy).
  String get label {
    switch (this) {
      case DocumentChecklistStatus.missing:
        return 'Missing';
      case DocumentChecklistStatus.pendingUpload:
        return 'Pending upload';
      case DocumentChecklistStatus.uploaded:
        return 'Uploaded';
      case DocumentChecklistStatus.reUploaded:
        return 'Re uploaded';
      case DocumentChecklistStatus.pendingReview:
        return 'Pending review';
      case DocumentChecklistStatus.approved:
        return 'Approved';
      case DocumentChecklistStatus.rejected:
        return 'Rejected';
    }
  }
}
