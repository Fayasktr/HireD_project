import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_image_rules.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/get_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverBankDetails? lastSaved;
  Either<Failure, Unit> saveResult = const Right(unit);
  Either<Failure, DriverBankAccount> getResult = const Right(
    DriverBankAccount(
      accountHolderName: 'Ravi Kumar',
      accountNumberMasked: 'XXXXXXXX9012',
      ifscCode: 'SBIN0001234',
      passbookImageUrl: 'https://cdn.example/passbook.jpg',
    ),
  );
  bool bankSaved = false;

  @override
  Future<Either<Failure, Unit>> saveBankDetails(
    DriverBankDetails details,
  ) async {
    lastSaved = details;
    bankSaved = true;
    return saveResult;
  }

  @override
  Future<bool> isBankDetailsSaved() async => bankSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {
    bankSaved = value;
  }

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() async =>
      getResult;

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

const _validImage = PickedDocumentImage(
  path: '/tmp/passbook.jpg',
  name: 'passbook.jpg',
  sizeInBytes: 2048,
);

DriverBankDetails _details({
  String holder = '  Ravi Kumar  ',
  String account = ' 123456789012 ',
  String ifsc = ' sbin0001234 ',
  PickedDocumentImage image = _validImage,
}) {
  return DriverBankDetails(
    accountHolderName: holder,
    accountNumber: account,
    ifscCode: ifsc,
    passbookImage: image,
  );
}

void main() {
  late _FakeProfileRepository repository;
  late SaveBankDetailsUseCase saveUseCase;
  late GetBankDetailsUseCase getUseCase;

  setUp(() {
    repository = _FakeProfileRepository();
    saveUseCase = SaveBankDetailsUseCase(repository);
    getUseCase = GetBankDetailsUseCase(repository);
  });

  group('SaveBankDetailsUseCase', () {
    test('trims holder / account and uppercases IFSC', () async {
      final result = await saveUseCase(_details());

      expect(result.isRight(), isTrue);
      expect(repository.lastSaved?.accountHolderName, 'Ravi Kumar');
      expect(repository.lastSaved?.accountNumber, '123456789012');
      expect(repository.lastSaved?.ifscCode, 'SBIN0001234');
    });

    test('rejects empty holder name', () async {
      final result = await saveUseCase(_details(holder: '   '));

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastSaved, isNull);
    });

    test('rejects short account number', () async {
      final result = await saveUseCase(_details(account: '12345678'));

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastSaved, isNull);
    });

    test('rejects invalid IFSC', () async {
      final result = await saveUseCase(_details(ifsc: 'INVALID'));

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastSaved, isNull);
    });

    test('rejects oversized passbook image', () async {
      final result = await saveUseCase(
        _details(
          image: PickedDocumentImage(
            path: '/tmp/huge.jpg',
            name: 'huge.jpg',
            sizeInBytes: DocumentImageRules.maxSizeInBytes + 1,
          ),
        ),
      );

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastSaved, isNull);
    });

    test('rejects unsupported extension', () async {
      final result = await saveUseCase(
        _details(
          image: const PickedDocumentImage(
            path: '/tmp/passbook.gif',
            name: 'passbook.gif',
            sizeInBytes: 1024,
          ),
        ),
      );

      expect(
        result.fold((f) => f, (_) => null),
        isA<ValidationFailure>(),
      );
      expect(repository.lastSaved, isNull);
    });
  });

  group('GetBankDetailsUseCase', () {
    test('returns bank account from repository', () async {
      final result = await getUseCase();

      expect(result.isRight(), isTrue);
      final account = result.getOrElse(
        (l) => throw StateError(l.message),
      );
      expect(account.accountHolderName, 'Ravi Kumar');
      expect(account.accountNumberMasked, 'XXXXXXXX9012');
      expect(account.ifscCode, 'SBIN0001234');
      expect(account.passbookImageUrl, isNotNull);
    });

    test('forwards repository failure', () async {
      repository.getResult = const Left(ServerFailure('Unavailable'));

      final result = await getUseCase();

      expect(
        result.fold((f) => f, (_) => null),
        isA<ServerFailure>(),
      );
    });
  });
}
