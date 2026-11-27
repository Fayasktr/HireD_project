/// Allowed image source for trip evidence photos.
///
/// Gallery is intentionally unsupported so admins never see mismatched
/// album shots as trip evidence.
enum EvidenceCaptureSource {
  camera;

  /// Gallery and other sources are rejected at the domain boundary.
  static bool isAllowed(EvidenceCaptureSource source) =>
      source == EvidenceCaptureSource.camera;

  /// Rejects any non-camera string from pickers / tests.
  static bool isAllowedName(String? raw) {
    return raw?.toLowerCase() == 'camera';
  }
}
