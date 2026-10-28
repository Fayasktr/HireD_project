import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_group.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:flutter_test/flutter_test.dart';

import '../fixtures.dart';

void main() {
  group('DriverDocumentGroup', () {
    test('groups six slots into four type rows', () {
      final groups = DriverDocumentGroup.fromDocuments(sampleDocuments());

      expect(groups.map((g) => g.documentType), [
        DriverDocumentType.drivingLicence,
        DriverDocumentType.aadhaar,
        DriverDocumentType.pan,
        DriverDocumentType.pcc,
      ]);
    });

    test('canView is false when all sides are missing', () {
      const group = DriverDocumentGroup(
        documentType: DriverDocumentType.aadhaar,
        sides: [
          DriverDocument(
            documentType: DriverDocumentType.aadhaar,
            side: DriverDocumentSide.front,
            status: DocumentChecklistStatus.missing,
          ),
          DriverDocument(
            documentType: DriverDocumentType.aadhaar,
            side: DriverDocumentSide.back,
            status: DocumentChecklistStatus.missing,
          ),
        ],
      );

      expect(group.canView, isFalse);
      expect(group.canUpdate, isTrue);
      expect(group.status, DocumentChecklistStatus.missing);
    });

    test('canUpdate is true when any side is rejected', () {
      const group = DriverDocumentGroup(
        documentType: DriverDocumentType.aadhaar,
        sides: [
          DriverDocument(
            documentType: DriverDocumentType.aadhaar,
            side: DriverDocumentSide.front,
            status: DocumentChecklistStatus.rejected,
            rejectionReason: 'Blurry',
          ),
          DriverDocument(
            documentType: DriverDocumentType.aadhaar,
            side: DriverDocumentSide.back,
            status: DocumentChecklistStatus.approved,
            viewUrl: 'https://signed.example/back',
          ),
        ],
      );

      expect(group.canUpdate, isTrue);
      expect(group.canView, isTrue);
      expect(group.status, DocumentChecklistStatus.rejected);
    });

    test('canUpdate is false for approved uploaded or pending review groups', () {
      const approved = DriverDocumentGroup(
        documentType: DriverDocumentType.pan,
        sides: [
          DriverDocument(
            documentType: DriverDocumentType.pan,
            side: DriverDocumentSide.single,
            status: DocumentChecklistStatus.approved,
            viewUrl: 'https://signed.example/pan',
          ),
        ],
      );
      const pendingReview = DriverDocumentGroup(
        documentType: DriverDocumentType.pcc,
        sides: [
          DriverDocument(
            documentType: DriverDocumentType.pcc,
            side: DriverDocumentSide.single,
            status: DocumentChecklistStatus.pendingReview,
            viewUrl: 'https://signed.example/pcc',
          ),
        ],
      );
      const uploaded = DriverDocumentGroup(
        documentType: DriverDocumentType.pcc,
        sides: [
          DriverDocument(
            documentType: DriverDocumentType.pcc,
            side: DriverDocumentSide.single,
            status: DocumentChecklistStatus.uploaded,
            viewUrl: 'https://signed.example/pcc',
          ),
        ],
      );

      expect(approved.canUpdate, isFalse);
      expect(approved.canView, isTrue);
      expect(pendingReview.canUpdate, isFalse);
      expect(uploaded.canUpdate, isFalse);
    });

    test('detects expired view URLs', () {
      final doc = DriverDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        status: DocumentChecklistStatus.approved,
        viewUrl: 'https://signed.example/pan',
        viewUrlExpiresAt: DateTime.utc(2026, 10, 18, 10, 15),
      );

      expect(doc.isViewable, isTrue);
      expect(doc.isViewUrlExpired(DateTime.utc(2026, 10, 18, 10, 14)), isFalse);
      expect(doc.isViewUrlExpired(DateTime.utc(2026, 10, 18, 10, 15)), isTrue);
    });
  });
}
