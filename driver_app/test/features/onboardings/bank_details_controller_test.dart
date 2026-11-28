import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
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
  Either<Failure, Unit> saveResult = const Right(unit);
  DriverBankDetails? lastSaved;
  int saveCalls = 0;
  bool bankSaved = false;

  @override
  Future<Either<Failure, Unit>> saveBankDetails(
    DriverBankDetails details,
  ) async {
    saveCalls++;
    lastSaved = details;
    return saveResult.fold(Left.new, (_) {
      bankSaved = true;
      return const Right(unit);
    });
  }

  @override
  Future<bool> isBankDetailsSaved() async => bankSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {
    bankSaved = value;
  }

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(
        const Left(ServerFailure('not used')),
      );

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) =>
      Future.value(const Right(unit));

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
}

const _validPassbook = PickedDocumentImage(
  path: '/tmp/passbook.jpg',
  name: 'passbook.jpg',
  sizeInBytes: 4096,
);

void main() {
  late _FakeImageRepository imageRepository;
  late _FakeProfileRepository profileRepository;
  late BankDetailsController controller;

  setUp(() {
    imageRepository = _FakeImageRepository(const Right(_validPassbook));
    profileRepository = _FakeProfileRepository();
    controller = BankDetailsController(
      PickDocumentImageUseCase(imageRepository),
      SaveBankDetailsUseCase(profileRepository),
    );
  });

  tearDown(() => controller.dispose());

  void fillValidFields() {
    controller
      ..updateHolderName('Ravi Kumar')
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('123456789012')
      ..updateIfsc('sbin0001234');
  }

  test('canContinue is false until passbook and fields are valid', () {
    expect(controller.canContinue, isFalse);
    expect(controller.hasPassbook, isFalse);
  });

  test('pickPassbook stores preview', () async {
    final failure = await controller.pickPassbook(ImagePickSource.gallery);

    expect(failure, isNull);
    expect(imageRepository.lastSource, ImagePickSource.gallery);
    expect(controller.hasPassbook, isTrue);
  });

  test('pickPassbook cancel keeps continue disabled', () async {
    imageRepository.result = const Right(null);

    final failure = await controller.pickPassbook(ImagePickSource.camera);

    expect(failure, isNull);
    expect(controller.hasPassbook, isFalse);
    expect(controller.canContinue, isFalse);
  });

  test('accountsMatch is false when confirm differs', () {
    controller
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('123456789013');

    expect(controller.accountsMatch, isFalse);
    expect(controller.canContinue, isFalse);
  });

  test('canContinue requires valid IFSC and matching accounts', () async {
    await controller.pickPassbook(ImagePickSource.gallery);
    fillValidFields();

    expect(controller.accountsMatch, isTrue);
    expect(controller.canContinue, isTrue);
  });

  test('save rejects incomplete form', () async {
    final failure = await controller.save();

    expect(failure, isA<ValidationFailure>());
    expect(profileRepository.saveCalls, 0);
  });

  test('save rejects mismatched account numbers', () async {
    await controller.pickPassbook(ImagePickSource.gallery);
    controller
      ..updateHolderName('Ravi')
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('999999999999')
      ..updateIfsc('SBIN0001234');

    final failure = await controller.save();

    expect(failure, isA<ValidationFailure>());
    expect(
      failure?.message,
      contains('do not match'),
    );
    expect(profileRepository.saveCalls, 0);
  });

  test('save succeeds with valid passbook and fields', () async {
    await controller.pickPassbook(ImagePickSource.gallery);
    fillValidFields();

    final failure = await controller.save();

    expect(failure, isNull);
    expect(profileRepository.saveCalls, 1);
    expect(profileRepository.bankSaved, isTrue);
    expect(profileRepository.lastSaved?.accountHolderName, 'Ravi Kumar');
    expect(profileRepository.lastSaved?.accountNumber, '123456789012');
    expect(profileRepository.lastSaved?.ifscCode, 'SBIN0001234');
  });

  test('save returns repository failure and keeps canContinue', () async {
    profileRepository.saveResult = const Left(ServerFailure('Save failed'));
    await controller.pickPassbook(ImagePickSource.gallery);
    fillValidFields();

    final failure = await controller.save();

    expect(failure, isA<ServerFailure>());
    expect(controller.canContinue, isTrue);
    expect(profileRepository.bankSaved, isFalse);
  });

  test('clearPassbook disables continue again', () async {
    await controller.pickPassbook(ImagePickSource.gallery);
    fillValidFields();
    expect(controller.canContinue, isTrue);

    controller.clearPassbook();

    expect(controller.hasPassbook, isFalse);
    expect(controller.canContinue, isFalse);
  });
}
