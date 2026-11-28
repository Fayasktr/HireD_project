import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverVehicleCapabilities? lastVehicle;
  OperatingLocation? lastLocation;
  Either<Failure, Unit> vehicleResult = const Right(unit);
  Either<Failure, Unit> locationResult = const Right(unit);
  bool bankSaved = false;
  bool profileUploaded = false;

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
  ) async {
    lastVehicle = capabilities;
    return vehicleResult;
  }

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) async {
    lastLocation = location;
    return locationResult;
  }

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => bankSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {
    bankSaved = value;
  }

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

void main() {
  group('SaveVehicleDetailsUseCase', () {
    late _FakeProfileRepository repository;
    late SaveVehicleDetailsUseCase useCase;

    setUp(() {
      repository = _FakeProfileRepository();
      useCase = SaveVehicleDetailsUseCase(repository);
    });

    test('saves complete multi-select capabilities', () async {
      final result = await useCase(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car, VehicleType.traveller},
          fuelTypes: {FuelType.electric, FuelType.fuel},
          gearTypes: {GearType.automatic},
        ),
      );

      expect(result.isRight(), isTrue);
      expect(repository.lastVehicle?.vehicleTypes, {
        VehicleType.car,
        VehicleType.traveller,
      });
      expect(repository.lastVehicle?.fuelTypes, {
        FuelType.electric,
        FuelType.fuel,
      });
      expect(repository.lastVehicle?.gearTypes, {GearType.automatic});
    });

    test('rejects Car selections missing fuel or gear', () async {
      final result = await useCase(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car},
          fuelTypes: {},
          gearTypes: {GearType.manual},
        ),
      );

      expect(result, isA<Left<Failure, Unit>>());
      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastVehicle, isNull);
    });

    test('allows non-car selections without fuel or gear', () async {
      final result = await useCase(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.pickup},
          fuelTypes: {},
          gearTypes: {},
        ),
      );

      expect(result.isRight(), isTrue);
      expect(repository.lastVehicle?.fuelTypeApiValues, ['FUEL']);
      expect(repository.lastVehicle?.gearTypeApiValues, ['MANUAL']);
    });
  });

  group('SaveOperatingLocationUseCase', () {
    late _FakeProfileRepository repository;
    late SaveOperatingLocationUseCase useCase;

    setUp(() {
      repository = _FakeProfileRepository();
      useCase = SaveOperatingLocationUseCase(repository);
    });

    test('trims fields and omits empty locality', () async {
      final result = await useCase(
        const OperatingLocation(
          zone: ' Ernakulam ',
          pincode: '682030',
          locality: '  ',
          regionId: ' 11111111-1111-4111-8111-111111111111 ',
        ),
      );

      expect(result.isRight(), isTrue);
      expect(repository.lastLocation?.zone, 'Ernakulam');
      expect(repository.lastLocation?.locality, isNull);
      expect(
        repository.lastLocation?.regionId,
        '11111111-1111-4111-8111-111111111111',
      );
      expect(
        repository.lastLocation?.regionIds,
        ['11111111-1111-4111-8111-111111111111'],
      );
    });

    test('normalizes regionIds with first as primary', () async {
      final result = await useCase(
        const OperatingLocation(
          zone: 'Kochi',
          regionIds: [
            ' 22222222-2222-4222-8222-222222222222 ',
            '11111111-1111-4111-8111-111111111111',
            '22222222-2222-4222-8222-222222222222',
          ],
        ),
      );

      expect(result.isRight(), isTrue);
      expect(
        repository.lastLocation?.regionId,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(repository.lastLocation?.regionIds, [
        '22222222-2222-4222-8222-222222222222',
        '11111111-1111-4111-8111-111111111111',
      ]);
    });

    test('allows empty pincode when regionId is provided', () async {
      final result = await useCase(
        const OperatingLocation(
          zone: 'Ernakulam',
          regionId: '11111111-1111-4111-8111-111111111111',
        ),
      );

      expect(result.isRight(), isTrue);
      expect(repository.lastLocation?.pincode, '');
    });

    test('rejects non-six-digit pincode when provided', () async {
      final result = await useCase(
        const OperatingLocation(
          zone: 'Ernakulam',
          pincode: '68203',
        ),
      );

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastLocation, isNull);
    });
  });
}
