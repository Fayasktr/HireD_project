import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_profile_picture.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../fakes.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late UpdateDriverProfilePicture useCase;

  setUp(() {
    repository = FakeDriverProfileRepository();
    useCase = UpdateDriverProfilePicture(repository);
  });

  test('uploads valid jpeg image', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.jpg',
      name: 'selfie.jpg',
      sizeInBytes: 2048,
    );

    final result = await useCase(image);

    expect(result, const Right('https://cdn.example/profile.jpg'));
    expect(repository.uploadProfilePictureCalls, 1);
  });

  test('rejects unsupported extension', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.gif',
      name: 'selfie.gif',
      sizeInBytes: 2048,
    );

    final result = await useCase(image);

    expect(result.isLeft(), isTrue);
    result.fold(
      (failure) => expect(failure, isA<ValidationFailure>()),
      (_) => fail('expected validation failure'),
    );
    expect(repository.uploadProfilePictureCalls, 0);
  });

  test('rejects image over 5 MB', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.jpg',
      name: 'selfie.jpg',
      sizeInBytes: 5 * 1024 * 1024 + 1,
    );

    final result = await useCase(image);

    expect(result.isLeft(), isTrue);
    expect(repository.uploadProfilePictureCalls, 0);
  });
}
