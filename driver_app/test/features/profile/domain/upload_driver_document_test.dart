import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_document.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../fakes.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late UploadDriverDocument useCase;

  setUp(() {
    repository = FakeDriverProfileRepository();
    useCase = UploadDriverDocument(repository);
  });

  test('forwards document type, side, and image to repository', () async {
    const image = PickedDocumentImage(
      path: '/tmp/pan.jpg',
      name: 'pan.jpg',
      sizeInBytes: 2048,
    );

    final result = await useCase(
      documentType: DriverDocumentType.pan,
      side: DriverDocumentSide.single,
      image: image,
    );

    expect(result, const Right(unit));
    expect(repository.uploadDocumentCalls, 1);
    expect(repository.lastDocumentType, DriverDocumentType.pan);
    expect(repository.lastUploadedDocumentSide, DriverDocumentSide.single);
    expect(repository.lastUploadedDocumentImage, image);
  });

  test('forwards ConflictFailure from repository', () async {
    repository.uploadDocumentResult = const Left(ConflictFailure('blocked'));

    final result = await useCase(
      documentType: DriverDocumentType.aadhaar,
      side: DriverDocumentSide.front,
      image: const PickedDocumentImage(
        path: '/tmp/a.jpg',
        name: 'a.jpg',
        sizeInBytes: 100,
      ),
    );

    expect(result.fold((f) => f, (_) => null), isA<ConflictFailure>());
  });

  test('forwards NetworkFailure from repository', () async {
    repository.uploadDocumentResult = const Left(NetworkFailure('offline'));

    final result = await useCase(
      documentType: DriverDocumentType.pcc,
      side: DriverDocumentSide.single,
      image: const PickedDocumentImage(
        path: '/tmp/pcc.jpg',
        name: 'pcc.jpg',
        sizeInBytes: 100,
      ),
    );

    expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });
}
