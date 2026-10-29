import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DocumentChecklistStatus.fromApi', () {
    test('maps every Prisma / checklist API value', () {
      expect(
        DocumentChecklistStatus.fromApi('PENDING_UPLOAD'),
        DocumentChecklistStatus.pendingUpload,
      );
      expect(
        DocumentChecklistStatus.fromApi('UPLOADED'),
        DocumentChecklistStatus.uploaded,
      );
      expect(
        DocumentChecklistStatus.fromApi('PENDING_REVIEW'),
        DocumentChecklistStatus.pendingReview,
      );
      expect(
        DocumentChecklistStatus.fromApi('APPROVED'),
        DocumentChecklistStatus.approved,
      );
      expect(
        DocumentChecklistStatus.fromApi('REJECTED'),
        DocumentChecklistStatus.rejected,
      );
      expect(
        DocumentChecklistStatus.fromApi('MISSING'),
        DocumentChecklistStatus.missing,
      );
    });

    test('defaults unknown values to missing', () {
      expect(
        DocumentChecklistStatus.fromApi('WEIRD'),
        DocumentChecklistStatus.missing,
      );
    });
  });

  group('DocumentChecklistStatus.label', () {
    test('exposes human-readable copy for each status', () {
      expect(DocumentChecklistStatus.missing.label, 'Missing');
      expect(DocumentChecklistStatus.pendingUpload.label, 'Pending upload');
      expect(DocumentChecklistStatus.uploaded.label, 'Uploaded');
      expect(DocumentChecklistStatus.pendingReview.label, 'Pending review');
      expect(DocumentChecklistStatus.approved.label, 'Approved');
      expect(DocumentChecklistStatus.rejected.label, 'Rejected');
    });
  });
}
