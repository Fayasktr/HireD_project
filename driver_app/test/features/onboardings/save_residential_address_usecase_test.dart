import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_residential_address_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverResidentialAddress? lastAddress;
  Either<Failure, Unit> saveResult = const Right(unit);

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async =>
      const Right(unit);

  @override
  Future<bool> isProfilePictureUploaded() async => true;

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {}

  @override
  Future<String?> readDriverName() async => null;

  @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async {
    lastAddress = address;
    return saveResult;
  }

  @override
  Future<Either<Failure, DriverResidentialAddress>>
      getResidentialAddress() async =>
          Left(const ServerFailure('not implemented'));

  @override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => false;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(
        const Right(
          DriverBankAccount(
            accountHolderName: 'Ravi',
            accountNumberMasked: 'XXXXXXXX9012',
            ifscCode: 'SBIN0001234',
          ),
        ),
      );
}

DriverResidentialAddress _sample({
  bool sameAsPermanent = true,
  String permanentPin = '682030',
  String currentPin = '682042',
}) {
  const permanent = ResidentialAddressFields(
    houseName: 'Rose Villa',
    addressLine: 'MG Road',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682030',
  );
  return DriverResidentialAddress(
    sameAsPermanent: sameAsPermanent,
    permanent: ResidentialAddressFields(
      houseName: permanent.houseName,
      addressLine: permanent.addressLine,
      district: permanent.district,
      state: permanent.state,
      pinCode: permanentPin,
    ),
    current: ResidentialAddressFields(
      houseName: 'Green Nest',
      addressLine: 'Infopark',
      district: 'Ernakulam',
      state: 'Kerala',
      pinCode: currentPin,
    ),
  );
}

void main() {
  late _FakeProfileRepository repository;
  late SaveResidentialAddressUseCase useCase;

  setUp(() {
    repository = _FakeProfileRepository();
    useCase = SaveResidentialAddressUseCase(repository);
  });

  test('saves same-as-permanent address and returns Right', () async {
    final result = await useCase(_sample());

    expect(result.isRight(), isTrue);
    expect(repository.lastAddress?.sameAsPermanent, isTrue);
    expect(repository.lastAddress?.permanent.pinCode, '682030');
  });

  test('saves distinct current address when sameAsPermanent is false', () async {
    final result = await useCase(_sample(sameAsPermanent: false));

    expect(result.isRight(), isTrue);
    expect(repository.lastAddress?.sameAsPermanent, isFalse);
    expect(repository.lastAddress?.current.pinCode, '682042');
  });

  test('rejects invalid permanent PIN before calling repository', () async {
    final result = await useCase(_sample(permanentPin: '123'));

    expect(result, isA<Left>());
    result.fold(
      (failure) => expect(failure, isA<ValidationFailure>()),
      (_) => fail('expected validation failure'),
    );
    expect(repository.lastAddress, isNull);
  });

  test('rejects invalid current PIN when addresses differ', () async {
    final result = await useCase(
      _sample(sameAsPermanent: false, currentPin: '12'),
    );

    expect(result, isA<Left>());
    expect(repository.lastAddress, isNull);
  });

  test('propagates repository failure', () async {
    repository.saveResult = const Left(ServerFailure('save failed'));
    final result = await useCase(_sample());

    expect(result, const Left(ServerFailure('save failed')));
  });
}
