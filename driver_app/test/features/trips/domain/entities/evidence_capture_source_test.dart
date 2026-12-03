import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('only camera is allowed', () {
    expect(
      EvidenceCaptureSource.isAllowed(EvidenceCaptureSource.camera),
      isTrue,
    );
    expect(EvidenceCaptureSource.isAllowedName('camera'), isTrue);
    expect(EvidenceCaptureSource.isAllowedName('gallery'), isFalse);
    expect(EvidenceCaptureSource.isAllowedName('CAMERA'), isTrue);
    expect(EvidenceCaptureSource.isAllowedName(null), isFalse);
  });
}
