import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/onboarding_session_controller.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/profile_picture_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeImageRepository implements DocumentImageRepository {
  _FakeImageRepository(this.result);
  Either<Failure, PickedDocumentImage?> result;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      result;
}

class _FakeProfileRepository implements OnboardingProfileRepository {
  int uploadCalls = 0;
  int bankSaveCalls = 0;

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
    return const Right(unit);
  }

  @override
  Future<bool> isProfilePictureUploaded() async => uploadCalls > 0;
  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {}
  @override
  Future<String?> readDriverName() async => 'Meera';

  @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress() async =>
      const Left(ServerFailure('not implemented'));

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
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) async {
    bankSaveCalls++;
    return const Right(unit);
  }

  @override
  Future<bool> isBankDetailsSaved() async => bankSaveCalls > 0;
  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() async =>
      const Left(ServerFailure('not used'));
}

const _selfie = PickedDocumentImage(
  path: '/tmp/selfie.jpg',
  name: 'selfie.jpg',
  sizeInBytes: 2048,
);

const _passbook = PickedDocumentImage(
  path: '/tmp/passbook.jpg',
  name: 'passbook.jpg',
  sizeInBytes: 4096,
);

DriverResidentialAddress _address({String pin = '682030'}) =>
    DriverResidentialAddress(
      sameAsPermanent: true,
      permanent: ResidentialAddressFields(
        houseName: 'Rose Villa',
        addressLine: 'MG Road',
        district: 'Ernakulam',
        state: 'Kerala',
        pinCode: pin,
      ),
      current: ResidentialAddressFields(
        houseName: 'Rose Villa',
        addressLine: 'MG Road',
        district: 'Ernakulam',
        state: 'Kerala',
        pinCode: pin,
      ),
    );

void main() {
  group('OnboardingSessionController change detection', () {
    test('address: unchanged after save, changed when a field differs', () {
      final session = OnboardingSessionController();
      expect(session.isAddressUnchanged(_address()), isFalse);

      session.markAddressSaved(_address());
      expect(session.isAddressUnchanged(_address()), isTrue);
      expect(session.isAddressUnchanged(_address(pin: '682031')), isFalse);
    });

    test('vehicle: capabilities and location compare by value', () {
      final session = OnboardingSessionController();
      const caps = DriverVehicleCapabilities(
        vehicleTypes: {VehicleType.car},
        fuelTypes: {FuelType.fuel},
        gearTypes: {GearType.manual},
      );
      const location = OperatingLocation(
        zone: 'Kochi',
        regionId: 'r1',
        regionIds: ['r1', 'r2'],
      );

      session.markVehicleSaved(capabilities: caps, location: location);

      expect(session.isCapabilitiesUnchanged(caps), isTrue);
      expect(
        session.isCapabilitiesUnchanged(
          const DriverVehicleCapabilities(
            vehicleTypes: {VehicleType.car, VehicleType.van},
            fuelTypes: {FuelType.fuel},
            gearTypes: {GearType.manual},
          ),
        ),
        isFalse,
      );
      expect(session.isLocationUnchanged(location), isTrue);
      expect(
        session.isLocationUnchanged(
          const OperatingLocation(zone: 'Kochi', regionIds: ['r1']),
        ),
        isFalse,
      );
    });

    test('reset clears saved fingerprints', () {
      final session = OnboardingSessionController()
        ..markAddressSaved(_address())
        ..markProfileImageUploaded(_selfie);

      session.reset();

      expect(session.isAddressUnchanged(_address()), isFalse);
      expect(session.isProfileImageUploaded(_selfie), isFalse);
      expect(session.profileImage, isNull);
    });
  });

  group('Profile picture: no re-upload when unchanged', () {
    test('second controller over same session skips the upload', () async {
      final session = OnboardingSessionController();
      final profile = _FakeProfileRepository();
      final images = _FakeImageRepository(const Right(_selfie));

      ProfilePictureController build() => ProfilePictureController(
            PickProfilePictureUseCase(images, profile),
            UploadProfilePictureUseCase(profile),
            ResolveProfileDriverNameUseCase(profile),
            session: session,
          );

      final first = build();
      await first.pickImage(ImagePickSource.gallery);
      expect(await first.uploadSelected(), isNull);
      expect(profile.uploadCalls, 1);
      first.dispose();

      // Driver went back: a rebuilt controller is seeded from the session
      // and Continue skips the upload entirely.
      final second = build();
      expect(second.hasImage, isTrue);
      expect(await second.uploadSelected(), isNull);
      expect(profile.uploadCalls, 1);
      second.dispose();
    });

    test('picking a different photo uploads again', () async {
      final session = OnboardingSessionController();
      final profile = _FakeProfileRepository();
      final images = _FakeImageRepository(const Right(_selfie));

      final controller = ProfilePictureController(
        PickProfilePictureUseCase(images, profile),
        UploadProfilePictureUseCase(profile),
        ResolveProfileDriverNameUseCase(profile),
        session: session,
      );
      await controller.pickImage(ImagePickSource.gallery);
      await controller.uploadSelected();
      expect(profile.uploadCalls, 1);

      images.result = const Right(
        PickedDocumentImage(
          path: '/tmp/selfie2.jpg',
          name: 'selfie2.jpg',
          sizeInBytes: 1024,
        ),
      );
      await controller.pickImage(ImagePickSource.camera);
      expect(await controller.uploadSelected(), isNull);
      expect(profile.uploadCalls, 2);
      controller.dispose();
    });
  });

  group('Bank: no re-save when unchanged', () {
    test('second save over same session is skipped; edits re-save', () async {
      final session = OnboardingSessionController();
      final profile = _FakeProfileRepository();
      final images = _FakeImageRepository(const Right(_passbook));

      BankDetailsController build() => BankDetailsController(
            PickDocumentImageUseCase(images),
            SaveBankDetailsUseCase(profile),
            session: session,
          );

      final first = build();
      await first.pickPassbook(ImagePickSource.gallery);
      first
        ..updateHolderName('Ravi Kumar')
        ..updateAccountNumber('123456789012')
        ..updateConfirmAccountNumber('123456789012')
        ..updateIfsc('SBIN0001234');
      expect(await first.save(), isNull);
      expect(profile.bankSaveCalls, 1);
      first.dispose();

      // Rebuilt screen is seeded from the session; saving again is a no-op.
      final second = build();
      expect(second.holderName, 'Ravi Kumar');
      expect(second.hasPassbook, isTrue);
      expect(await second.save(), isNull);
      expect(profile.bankSaveCalls, 1);

      second.updateHolderName('Ravi K');
      expect(await second.save(), isNull);
      expect(profile.bankSaveCalls, 2);
      second.dispose();
    });
  });
}
