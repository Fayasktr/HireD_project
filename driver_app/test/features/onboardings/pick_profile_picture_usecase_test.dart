import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_profile_picture_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeImages implements DocumentImageRepository {
  _FakeImages(this.result);

  Either<Failure, PickedDocumentImage?> result;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      result;
}

class _FakeProfile implements OnboardingProfileRepository {
  int compressCalls = 0;
  Either<Failure, PickedDocumentImage> compressResult = const Right(
    PickedDocumentImage(
      path: '/tmp/compressed.jpg',
      name: 'compressed.jpg',
      sizeInBytes: 1024,
    ),
  );

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async {
    compressCalls++;
    return compressResult;
  }

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async =>
      const Right(unit);

  @override
  Future<bool> isProfilePictureUploaded() async => false;

  @override
  Future<bool> isAddressSubmitted() async => true;

  @override
  Future<void> setAddressSubmitted({required bool value}) async {}

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {}

  @override
  Future<String?> readDriverName() async => null;

    @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async => const Right(unit);

  @override
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress() async =>
      Left(const ServerFailure('not implemented'));
@override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => false;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(const Left(ServerFailure('unused')));
}

void main() {
  late _FakeImages images;
  late _FakeProfile profile;
  late PickProfilePictureUseCase useCase;

  setUp(() {
    images = _FakeImages(
      const Right(
        PickedDocumentImage(
          path: '/tmp/raw.webp',
          name: 'raw.webp',
          sizeInBytes: 4096,
        ),
      ),
    );
    profile = _FakeProfile();
    useCase = PickProfilePictureUseCase(images, profile);
  });

  test('compresses before returning the selected selfie', () async {
    final result = await useCase(ImagePickSource.gallery);

    expect(result.isRight(), isTrue);
    expect(profile.compressCalls, 1);
    expect(
      result.fold((_) => null, (image) => image?.path),
      '/tmp/compressed.jpg',
    );
  });

  test('returns null without compressing when the picker is cancelled',
      () async {
    images.result = const Right(null);

    final result = await useCase(ImagePickSource.camera);

    expect(result, const Right<Failure, PickedDocumentImage?>(null));
    expect(profile.compressCalls, 0);
  });

  test('rejects unsupported raw extensions before compress', () async {
    images.result = const Right(
      PickedDocumentImage(
        path: '/tmp/x.gif',
        name: 'x.gif',
        sizeInBytes: 100,
      ),
    );

    final result = await useCase(ImagePickSource.gallery);

    expect(result.isLeft(), isTrue);
    expect(profile.compressCalls, 0);
  });
}
