import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DriverDocument.canUpdate', () {
    test('should allow update when status is missing', () {
      const doc = DriverDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        status: DocumentChecklistStatus.missing,
      );

      expect(doc.canUpdate, isTrue);
    });

    test('should allow update when status is rejected', () {
      const doc = DriverDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        status: DocumentChecklistStatus.rejected,
        rejectionReason: 'Blurry',
      );

      expect(doc.canUpdate, isTrue);
    });

    test('should not allow update when status is approved', () {
      const doc = DriverDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        status: DocumentChecklistStatus.approved,
        viewUrl: 'https://example.com',
      );

      expect(doc.canUpdate, isFalse);
    });

    test('should not allow update when status is pending review', () {
      const doc = DriverDocument(
        documentType: DriverDocumentType.aadhaar,
        side: DriverDocumentSide.front,
        status: DocumentChecklistStatus.pendingReview,
      );

      expect(doc.canUpdate, isFalse);
    });
  });

  group('DriverAccountStatus.fromApi', () {
    test('should map known statuses', () {
      expect(
        DriverAccountStatus.fromApi('PENDING_ONBOARDING'),
        DriverAccountStatus.pendingOnboarding,
      );
      expect(
        DriverAccountStatus.fromApi('PENDING_REVIEW'),
        DriverAccountStatus.pendingReview,
      );
      expect(
        DriverAccountStatus.fromApi('ACTIVE'),
        DriverAccountStatus.active,
      );
      expect(
        DriverAccountStatus.fromApi('SUSPENDED'),
        DriverAccountStatus.suspended,
      );
    });

    test('should map unknown or null status to unknown', () {
      expect(DriverAccountStatus.fromApi(null), DriverAccountStatus.unknown);
      expect(DriverAccountStatus.fromApi('WEIRD'), DriverAccountStatus.unknown);
    });
  });

  group('DriverDocumentSide.fromApi', () {
    test('should map FRONT BACK and SINGLE', () {
      expect(DriverDocumentSide.fromApi('FRONT'), DriverDocumentSide.front);
      expect(DriverDocumentSide.fromApi('BACK'), DriverDocumentSide.back);
      expect(DriverDocumentSide.fromApi('SINGLE'), DriverDocumentSide.single);
    });

    test('should default unknown side to single', () {
      expect(DriverDocumentSide.fromApi(null), DriverDocumentSide.single);
      expect(DriverDocumentSide.fromApi('SIDEWAYS'), DriverDocumentSide.single);
    });
  });
}
