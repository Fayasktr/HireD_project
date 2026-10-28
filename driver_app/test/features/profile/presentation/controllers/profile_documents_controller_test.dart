import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late ProfileDocumentsController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = ProfileDocumentsController(
      getDocuments: GetDriverDocuments(repository),
      getDocumentsByType: GetDriverDocumentsByType(repository),
    );
  });

  tearDown(() => controller.dispose());

  group('ProfileDocumentsController load', () {
    test('should expose loading then loaded with six document slots', () async {
      repository.delay = const Duration(milliseconds: 30);
      final future = controller.load();

      expect(controller.phase, ProfileLoadPhase.loading);

      await future;

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.documents, hasLength(6));
    });

    test('should keep missing slots with null viewUrl', () async {
      await controller.load();

      final missing = controller.documents
          .where((d) => d.status == DocumentChecklistStatus.missing);
      expect(missing, isNotEmpty);
      for (final doc in missing) {
        expect(doc.viewUrl, isNull);
      }
    });

    test('should map NetworkFailure to noInternet phase', () async {
      repository.documentsResult = const Left(NetworkFailure('offline'));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.noInternet);
      expect(controller.errorMessage, isNotNull);
    });

    test('should map ServerFailure to error phase', () async {
      repository.documentsResult = const Left(ServerFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.error);
    });

    test('should map UnauthorizedFailure to unauthorized phase', () async {
      repository.documentsResult = const Left(UnauthorizedFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.unauthorized);
    });

    test('should ignore duplicate load while a request is in flight', () async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;

      final first = controller.load();
      final second = controller.load();
      gate.complete();
      await Future.wait([first, second]);

      expect(repository.documentsCalls, 1);
    });

    test('should reload when retry is called after network failure', () async {
      repository.documentsResult = const Left(NetworkFailure());
      await controller.load();
      repository.documentsResult = Right(sampleDocuments());

      await controller.retry();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(repository.documentsCalls, 2);
    });
  });

  group('ProfileDocumentsController loadByType', () {
    test('should request a single document type', () async {
      final result = await controller.loadByType(DriverDocumentType.aadhaar);

      expect(repository.lastDocumentType, DriverDocumentType.aadhaar);
      expect(result.isRight(), isTrue);
    });

    test('should return Left when document type request fails', () async {
      repository.documentsByTypeResult =
          const Left(ServerFailure('Unsupported document type'));

      final result = await controller.loadByType(DriverDocumentType.pan);

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });

  group('ProfileDocumentsController URL freshness', () {
    test('should soft-reload when a view URL is expired without blanking UI',
        () async {
      repository.documentsResult = Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.approved,
          viewUrl: 'https://signed.example/pan',
          viewUrlExpiresAt: DateTime.utc(2026, 10, 1),
        ),
      ]);
      await controller.load();
      expect(repository.documentsCalls, 1);
      expect(controller.phase, ProfileLoadPhase.loaded);

      repository.delay = const Duration(milliseconds: 20);
      final refresh = controller.ensureFreshList(
        now: DateTime.utc(2026, 10, 19),
      );
      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.isRefreshing, isTrue);
      expect(controller.documents, isNotEmpty);

      await refresh;

      expect(repository.documentsCalls, 2);
      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.isRefreshing, isFalse);
    });

    test('should keep previous documents when soft refresh fails', () async {
      repository.documentsResult = Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.approved,
          viewUrl: 'https://signed.example/pan',
          viewUrlExpiresAt: DateTime.utc(2026, 10, 1),
        ),
      ]);
      await controller.load();

      repository.documentsResult = const Left(NetworkFailure('offline'));
      await controller.ensureFreshList(now: DateTime.utc(2026, 10, 19));

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.documents, isNotEmpty);
      expect(controller.errorMessage, isNotNull);
    });

    test('should skip list reload when URLs are still valid', () async {
      await controller.load();

      await controller.ensureFreshList(now: DateTime.utc(2026, 10, 17));

      expect(repository.documentsCalls, 1);
    });

    test('should refresh by type when cached URL expired', () async {
      repository.documentsResult = Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.approved,
          viewUrl: 'https://signed.example/pan',
          viewUrlExpiresAt: DateTime.utc(2026, 10, 1),
        ),
      ]);
      await controller.load();
      repository.documentsByTypeResult = Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.approved,
          viewUrl: 'https://signed.example/pan-fresh',
          viewUrlExpiresAt: DateTime.utc(2099, 1, 1),
        ),
      ]);

      final result = await controller.ensureFreshByType(
        DriverDocumentType.pan,
        now: DateTime.utc(2026, 10, 19),
      );

      expect(result.isRight(), isTrue);
      expect(repository.documentsByTypeCalls, 1);
      expect(repository.lastDocumentType, DriverDocumentType.pan);
    });

    test('should expose grouped cards from six slots', () async {
      await controller.load();

      expect(controller.groups, hasLength(4));
      expect(controller.totalGroupCount, 4);
    });
  });
}
