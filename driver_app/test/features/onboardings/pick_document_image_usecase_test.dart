import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_image_rules.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeDocumentImageRepository repository;
  late PickDocumentImageUseCase useCase;

  setUp(() {
    repository = FakeDocumentImageRepository(const Right(validImage));
    useCase = PickDocumentImageUseCase(repository);
  });

  test('returns the image and forwards the source', () async {
    final result = await useCase(ImagePickSource.camera);

    expect(result.toNullable(), validImage);
    expect(repository.lastSource, ImagePickSource.camera);
  });

  test('returns null when the user cancels', () async {
    repository.result = const Right(null);

    final result = await useCase(ImagePickSource.gallery);

    expect(result.isRight(), isTrue);
    expect(result.toNullable(), isNull);
  });

  test('rejects unsupported file types', () async {
    repository.result = const Right(
      PickedDocumentImage(path: '/a.webp', name: 'a.webp', sizeInBytes: 10),
    );

    final result = await useCase(ImagePickSource.gallery);

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('accepts upper-case extensions', () async {
    repository.result = const Right(
      PickedDocumentImage(path: '/a.PNG', name: 'a.PNG', sizeInBytes: 10),
    );

    final result = await useCase(ImagePickSource.gallery);

    expect(result.isRight(), isTrue);
  });

  test('rejects images larger than the limit', () async {
    repository.result = const Right(
      PickedDocumentImage(
        path: '/a.jpg',
        name: 'a.jpg',
        sizeInBytes: DocumentImageRules.maxSizeInBytes + 1,
      ),
    );

    final result = await useCase(ImagePickSource.gallery);

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('accepts an image exactly at the limit', () async {
    repository.result = const Right(
      PickedDocumentImage(
        path: '/a.jpg',
        name: 'a.jpg',
        sizeInBytes: DocumentImageRules.maxSizeInBytes,
      ),
    );

    final result = await useCase(ImagePickSource.gallery);

    expect(result.isRight(), isTrue);
  });

  test('propagates repository failures', () async {
    repository.result = const Left(PermissionFailure());

    final result = await useCase(ImagePickSource.camera);

    expect(result.getLeft().toNullable(), isA<PermissionFailure>());
  });
}
