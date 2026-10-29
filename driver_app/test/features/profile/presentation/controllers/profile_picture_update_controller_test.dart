import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_profile_picture.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_picture_update_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

class _FakeImageRepository implements DocumentImageRepository {
  _FakeImageRepository(this.result);

  Either<Failure, PickedDocumentImage?> result;
  ImagePickSource? lastSource;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async {
    lastSource = source;
    return result;
  }
}

const _validImage = PickedDocumentImage(
  path: '/tmp/selfie.jpg',
  name: 'selfie.jpg',
  sizeInBytes: 2048,
);

void main() {
  late FakeDriverProfileRepository profileRepository;
  late _FakeImageRepository imageRepository;
  late ProfilePictureUpdateController controller;

  setUp(() {
    profileRepository = FakeDriverProfileRepository();
    imageRepository = _FakeImageRepository(const Right(_validImage));
    controller = ProfilePictureUpdateController(
      images: imageRepository,
      updateProfilePicture: UpdateDriverProfilePicture(profileRepository),
    );
  });

  tearDown(() => controller.dispose());

  test('pickAndUpload uploads picked image and returns URL', () async {
    final result = await controller.pickAndUpload(ImagePickSource.gallery);

    expect(result.isSuccess, isTrue);
    expect(result.url, 'https://cdn.example/profile.jpg');
    expect(imageRepository.lastSource, ImagePickSource.gallery);
    expect(profileRepository.uploadProfilePictureCalls, 1);
    expect(controller.isBusy, isFalse);
  });

  test('pickAndUpload returns cancelled when picker dismisses', () async {
    imageRepository.result = const Right(null);

    final result = await controller.pickAndUpload(ImagePickSource.camera);

    expect(result.cancelled, isTrue);
    expect(profileRepository.uploadProfilePictureCalls, 0);
  });

  test('pickAndUpload returns failure when pick fails', () async {
    imageRepository.result = const Left(ImagePickFailure('denied'));

    final result = await controller.pickAndUpload(ImagePickSource.camera);

    expect(result.failure, isA<ImagePickFailure>());
    expect(profileRepository.uploadProfilePictureCalls, 0);
  });

  test('pickAndUpload returns failure when upload fails', () async {
    profileRepository.uploadProfilePictureResult =
        const Left(ServerFailure('upload failed'));

    final result = await controller.pickAndUpload(ImagePickSource.gallery);

    expect(result.failure, isA<ServerFailure>());
    expect(result.isSuccess, isFalse);
  });

  test('second call while busy is ignored', () async {
    final gate = Completer<void>();
    profileRepository.gate = () => gate.future;

    final first = controller.pickAndUpload(ImagePickSource.gallery);
    await Future<void>.delayed(Duration.zero);
    expect(controller.isBusy, isTrue);

    final second = await controller.pickAndUpload(ImagePickSource.camera);
    expect(second.cancelled, isTrue);

    gate.complete();
    final firstResult = await first;
    expect(firstResult.isSuccess, isTrue);
    expect(profileRepository.uploadProfilePictureCalls, 1);
  });
}
