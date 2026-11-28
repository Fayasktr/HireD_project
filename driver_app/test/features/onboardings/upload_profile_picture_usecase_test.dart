import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  PickedDocumentImage? lastImage;
  Either<Failure, Unit> uploadResult = const Right(unit);
  bool profileUploaded = false;

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    lastImage = image;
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
  Future<String?> readDriverName() async => 'Driver';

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

void main() {
  late _FakeProfileRepository repository;
  late UploadProfilePictureUseCase useCase;

  setUp(() {
    repository = _FakeProfileRepository();
    useCase = UploadProfilePictureUseCase(repository);
  });

  test('uploads a valid jpg and returns Right', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.jpg',
      name: 'selfie.jpg',
      sizeInBytes: 2048,
    );

    final result = await useCase(image);

    expect(result.isRight(), isTrue);
    expect(repository.lastImage, image);
    expect(repository.profileUploaded, isTrue);
  });

  test('rejects unsupported extensions', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.gif',
      name: 'selfie.gif',
      sizeInBytes: 2048,
    );

    final result = await useCase(image);

    expect(result.isLeft(), isTrue);
    expect(
      result.fold((f) => f, (_) => null),
      isA<ValidationFailure>(),
    );
    expect(repository.lastImage, isNull);
  });

  test('accepts webp images', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.webp',
      name: 'selfie.webp',
      sizeInBytes: 2048,
    );

    final result = await useCase(image);

    expect(result.isRight(), isTrue);
    expect(repository.lastImage, image);
  });

  test('rejects images over the 5 MB profile limit', () async {
    const image = PickedDocumentImage(
      path: '/tmp/selfie.jpg',
      name: 'selfie.jpg',
      sizeInBytes: 6 * 1024 * 1024,
    );

    final result = await useCase(image);

    expect(result.isLeft(), isTrue);
    expect(repository.lastImage, isNull);
  });

  test('rejects empty image path', () async {
    const image = PickedDocumentImage(
      path: '   ',
      name: 'selfie.jpg',
      sizeInBytes: 1024,
    );

    final result = await useCase(image);

    expect(result.isLeft(), isTrue);
    expect(repository.lastImage, isNull);
  });

  test('propagates repository upload failures', () async {
    repository.uploadResult = const Left(NetworkFailure());
    const image = PickedDocumentImage(
      path: '/tmp/selfie.jpg',
      name: 'selfie.jpg',
      sizeInBytes: 1024,
    );

    final result = await useCase(image);

    expect(result, isA<Left<Failure, Unit>>());
    expect(repository.profileUploaded, isFalse);
  });
}
