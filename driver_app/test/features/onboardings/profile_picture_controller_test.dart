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
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/profile_picture_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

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

class _FakeProfileRepository implements OnboardingProfileRepository {
  Either<Failure, Unit> uploadResult = const Right(unit);
  bool profileUploaded = false;
  String? driverName = 'Meera';
  int uploadCalls = 0;

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    uploadCalls++;
    return uploadResult.fold(Left.new, (_) {
      profileUploaded = true;
      return const Right(unit);
    });
  }

  @override
  Future<bool> isProfilePictureUploaded() async => profileUploaded;

  @override
  Future<bool> isAddressSubmitted() async => true;

  @override
  Future<void> setAddressSubmitted({required bool value}) async {}

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {
    profileUploaded = value;
  }

  @override
  Future<String?> readDriverName() async => driverName;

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
      Future.value(const Left(ServerFailure('not used')));
}

const _validImage = PickedDocumentImage(
  path: '/tmp/selfie.jpg',
  name: 'selfie.jpg',
  sizeInBytes: 2048,
);

void main() {
  late _FakeImageRepository imageRepository;
  late _FakeProfileRepository profileRepository;
  late ProfilePictureController controller;

  setUp(() {
    imageRepository = _FakeImageRepository(const Right(_validImage));
    profileRepository = _FakeProfileRepository();
    controller = ProfilePictureController(
      PickProfilePictureUseCase(
        imageRepository,
        profileRepository,
      ),
      UploadProfilePictureUseCase(profileRepository),
      ResolveProfileDriverNameUseCase(profileRepository),
      initialDriverName: 'Temp',
    );
  });

  tearDown(() => controller.dispose());

  test('canContinue is false until an image is selected', () {
    expect(controller.canContinue, isFalse);
    expect(controller.hasImage, isFalse);
  });

  test('pickImage stores preview and enables continue', () async {
    final failure = await controller.pickImage(ImagePickSource.gallery);

    expect(failure, isNull);
    expect(imageRepository.lastSource, ImagePickSource.gallery);
    expect(controller.hasImage, isTrue);
    expect(controller.imagePath, _validImage.path);
    expect(controller.canContinue, isTrue);
  });

  test('pickImage cancel keeps continue disabled', () async {
    imageRepository.result = const Right(null);

    final failure = await controller.pickImage(ImagePickSource.camera);

    expect(failure, isNull);
    expect(controller.hasImage, isFalse);
    expect(controller.canContinue, isFalse);
  });

  test('pickImage surfaces validation failures', () async {
    imageRepository.result = const Left(
      ValidationFailure('Only JPG or PNG images are supported'),
    );

    final failure = await controller.pickImage(ImagePickSource.gallery);

    expect(failure, isA<ValidationFailure>());
    expect(controller.canContinue, isFalse);
  });

  test('uploadSelected requires an image', () async {
    final failure = await controller.uploadSelected();

    expect(failure, isA<ValidationFailure>());
    expect(profileRepository.uploadCalls, 0);
  });

  test('uploadSelected succeeds after pick and sets local flag via repo',
      () async {
    await controller.pickImage(ImagePickSource.gallery);

    final failure = await controller.uploadSelected();

    expect(failure, isNull);
    expect(profileRepository.uploadCalls, 1);
    expect(profileRepository.profileUploaded, isTrue);
  });

  test('uploadSelected returns repository failure and keeps canContinue',
      () async {
    profileRepository.uploadResult =
        const Left(ServerFailure('Upload failed'));
    await controller.pickImage(ImagePickSource.gallery);

    final failure = await controller.uploadSelected();

    expect(failure, isA<ServerFailure>());
    expect(controller.canContinue, isTrue);
    expect(profileRepository.profileUploaded, isFalse);
  });

  test('clearImage disables continue again', () async {
    await controller.pickImage(ImagePickSource.gallery);
    controller.clearImage();

    expect(controller.hasImage, isFalse);
    expect(controller.canContinue, isFalse);
  });

  test('loadDriverName replaces initial name from repository', () async {
    await controller.loadDriverName();

    expect(controller.driverName, 'Meera');
  });
}
