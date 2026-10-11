/// UI / controller phase for one document row during Accept & Submit.
enum DocumentUploadPhase {
  /// Not uploaded yet (local image may still be present).
  idle,

  /// upload-url → S3 PUT → complete in progress for this document.
  uploading,

  /// All required sides confirmed on the backend (or restored from a flag).
  uploaded,

  /// Last attempt failed; user can retry.
  failed,
}
