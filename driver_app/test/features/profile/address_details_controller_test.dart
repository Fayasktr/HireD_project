import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_address.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_address.dart';
import 'package:driver_app/features/profile/presentation/controllers/address_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements DriverProfileRepository {
  Either<Failure, DriverResidentialAddress> getResult = const Right(_address);
  Either<Failure, DriverResidentialAddress> updateResult =
      const Right(_address);
  DriverResidentialAddress? lastUpdate;

  @override
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo() async =>
      Left(const ServerFailure());

  @override
  Future<Either<Failure, DriverResidentialAddress>> getAddress() async =>
      getResult;

  @override
  Future<Either<Failure, DriverResidentialAddress>> updateAddress(
    DriverResidentialAddress address,
  ) async {
    lastUpdate = address;
    return updateResult;
  }

  @override
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile() async =>
      Left(const ServerFailure());

  @override
  Future<Either<Failure, DriverVehicleCapabilities>>
      getVehicleCapabilities() async =>
          Left(const ServerFailure());

  @override
  Future<Either<Failure, Unit>> updateVehicleCapabilities(
    DriverVehicleCapabilities capabilities,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> updateLocation({
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  }) async =>
      const Right(unit);

  @override
  Future<Either<Failure, DriverBankDetails>> getBankDetails() async =>
      Left(const ServerFailure());

  @override
  Future<Either<Failure, DriverBankDetails>> updateBankDetails(
    BankAccountUpdate update,
  ) async =>
      Left(const ServerFailure());

  @override
  Future<Either<Failure, Unit>> uploadPassbook(
    PickedDocumentImage image,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, List<DriverDocument>>> getDocuments() async =>
      const Right([]);

  @override
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  ) async =>
      const Right([]);

  @override
  Future<Either<Failure, Unit>> uploadDocument({
    required DriverDocumentType documentType,
    required DriverDocumentSide side,
    required PickedDocumentImage image,
  }) async =>
      const Right(unit);

  @override
  Future<Either<Failure, String>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async =>
      const Right('https://cdn.example/photo.jpg');

  @override
  Future<Either<Failure, Unit>> sendEmailUpdateOtp(String email) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> verifyEmailUpdateOtp({
    required String email,
    required String otp,
  }) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> sendPhoneUpdateOtp(String phone) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> verifyPhoneUpdateOtp({
    required String phone,
    required String otp,
  }) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async =>
      const Right(unit);
}

const _address = DriverResidentialAddress(
  sameAsPermanent: true,
  permanent: ResidentialAddressFields(
    houseName: 'Rose Villa',
    addressLine: 'MG Road',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682030',
  ),
  current: ResidentialAddressFields(
    houseName: 'Rose Villa',
    addressLine: 'MG Road',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682030',
  ),
);

void main() {
  late _FakeProfileRepository repository;
  late AddressDetailsController controller;

  setUp(() {
    repository = _FakeProfileRepository();
    controller = AddressDetailsController(
      getAddress: GetDriverAddress(repository),
      updateAddress: UpdateDriverAddress(repository),
    );
  });

  test('load success sets loaded phase and address', () async {
    await controller.load();

    expect(controller.phase, ProfileLoadPhase.loaded);
    expect(controller.address?.permanent.pinCode, '682030');
    expect(controller.isEditing, isFalse);
  });

  test('load not found with canEdit opens empty edit form', () async {
    repository.getResult =
        const Left(NotFoundFailure('Residential address not found'));

    await controller.load();

    expect(controller.phase, ProfileLoadPhase.loaded);
    expect(controller.isEditing, isTrue);
    expect(controller.address?.permanent.houseName, isEmpty);
  });

  test('load not found without canEdit maps to notFound phase', () async {
    controller = AddressDetailsController(
      getAddress: GetDriverAddress(repository),
      updateAddress: UpdateDriverAddress(repository),
      canEdit: false,
    );
    repository.getResult =
        const Left(NotFoundFailure('Residential address not found'));

    await controller.load();

    expect(controller.phase, ProfileLoadPhase.notFound);
    expect(controller.address, isNull);
  });

  test('save success updates address and exits edit mode', () async {
    await controller.load();
    controller.startEditing();
    expect(controller.isEditing, isTrue);

    final failure = await controller.save(_address);

    expect(failure, isNull);
    expect(controller.isEditing, isFalse);
    expect(repository.lastUpdate?.permanent.houseName, 'Rose Villa');
  });

  test('save failure returns Failure and stays editable', () async {
    repository.updateResult = const Left(ServerFailure('Could not update'));
    await controller.load();
    controller.startEditing();

    final failure = await controller.save(_address);

    expect(failure, isA<ServerFailure>());
    expect(controller.isEditing, isTrue);
  });
}
