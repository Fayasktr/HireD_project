import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  String? name = 'Repo Name';

  @override
  Future<String?> readDriverName() async => name;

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
  late ResolveProfileDriverNameUseCase useCase;

  setUp(() {
    repository = _FakeProfileRepository();
    useCase = ResolveProfileDriverNameUseCase(repository);
  });

  test('prefers a non-empty preferredName over repository', () async {
    final name = await useCase(preferredName: '  Preferred  ');
    expect(name, 'Preferred');
  });

  test('falls back to repository when preferredName is blank', () async {
    final name = await useCase(preferredName: '   ');
    expect(name, 'Repo Name');
  });

  test('returns null when neither preferred nor repository has a name', () async {
    repository.name = null;
    final name = await useCase();
    expect(name, isNull);
  });
}
