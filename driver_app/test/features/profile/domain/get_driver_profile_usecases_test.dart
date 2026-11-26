import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_location.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../fakes.dart';
import '../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;

  setUp(() {
    repository = FakeDriverProfileRepository();
  });

  group('GetDriverPersonalInfo', () {
    test('should return personal info from repository', () async {
      final useCase = GetDriverPersonalInfo(repository);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      expect(repository.personalInfoCalls, 1);
      result.fold(
        (_) => fail('expected success'),
        (info) => expect(info.driverCode, 'DRV-1001'),
      );
    });

    test('should forward NetworkFailure from repository', () async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));
      final useCase = GetDriverPersonalInfo(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should forward UnauthorizedFailure from repository', () async {
      repository.personalInfoResult = const Left(UnauthorizedFailure());
      final useCase = GetDriverPersonalInfo(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
    });
  });

  group('GetDriverVehicleProfile', () {
    test('should return vehicle profile from repository', () async {
      final useCase = GetDriverVehicleProfile(repository);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      expect(repository.vehicleCalls, 1);
    });

    test('should forward NetworkFailure from repository', () async {
      repository.vehicleResult = const Left(NetworkFailure());
      final useCase = GetDriverVehicleProfile(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should return null-field profile without inventing defaults',
        () async {
      repository.vehicleResult = Right(sampleVehicleProfile(nullFields: true));
      final useCase = GetDriverVehicleProfile(repository);

      final result = await useCase();

      result.fold(
        (_) => fail('expected success'),
        (profile) {
          expect(profile.location.zone, isNull);
          expect(profile.location.regionId, isNull);
          expect(profile.vehicle.vehicleType, isNull);
          expect(profile.vehicle.vehicleNumber, isNull);
        },
      );
    });
  });

  group('UpdateDriverLocation', () {
    test('should forward zone and regionId to the repository', () async {
      final useCase = UpdateDriverLocation(repository);

      final result = await useCase(
        zone: '  Kochi  ',
        regionId: ' 22222222-2222-4222-8222-222222222222 ',
      );

      expect(result.isRight(), isTrue);
      expect(repository.updateLocationCalls, 1);
      expect(repository.lastUpdatedZone, 'Kochi');
      expect(
        repository.lastUpdatedRegionId,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(repository.lastUpdatedRegionIds, [
        '22222222-2222-4222-8222-222222222222',
      ]);
    });

    test('should forward regionIds with first as primary', () async {
      final useCase = UpdateDriverLocation(repository);

      final result = await useCase(
        zone: 'Kochi',
        regionIds: const [
          '22222222-2222-4222-8222-222222222222',
          '11111111-1111-4111-8111-111111111111',
        ],
      );

      expect(result.isRight(), isTrue);
      expect(
        repository.lastUpdatedRegionId,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(repository.lastUpdatedRegionIds, [
        '22222222-2222-4222-8222-222222222222',
        '11111111-1111-4111-8111-111111111111',
      ]);
    });

    test('should reject blank zone without calling repository', () async {
      final useCase = UpdateDriverLocation(repository);

      final result = await useCase(zone: '   ');

      expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
      expect(repository.updateLocationCalls, 0);
    });
  });

  group('GetDriverBankDetails', () {
    test('should return bank details from repository', () async {
      final useCase = GetDriverBankDetails(repository);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      expect(repository.bankCalls, 1);
      result.fold(
        (_) => fail('expected success'),
        (bank) {
          expect(bank.accountHolderName, 'Ravi Kumar');
          expect(bank.accountNumberMasked, 'XXXXXXXX9012');
          expect(bank.ifscCode, 'SBIN0001234');
        },
      );
    });

    test('should forward NotFoundFailure from repository', () async {
      repository.bankResult = const Left(NotFoundFailure());
      final useCase = GetDriverBankDetails(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<NotFoundFailure>());
    });

    test('should forward NetworkFailure from repository', () async {
      repository.bankResult = const Left(NetworkFailure());
      final useCase = GetDriverBankDetails(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });

  group('UpdateDriverBankDetails', () {
    const validUpdate = BankAccountUpdate(
      accountHolderName: 'Ravi Kumar',
      accountNumber: '123456789012',
      ifscCode: 'sbin0001234',
    );

    test('should normalize IFSC and call repository', () async {
      final useCase = UpdateDriverBankDetails(repository);

      final result = await useCase(validUpdate);

      expect(result.isRight(), isTrue);
      expect(repository.updateBankCalls, 1);
      expect(repository.lastBankUpdate?.ifscCode, 'SBIN0001234');
      expect(repository.lastBankUpdate?.accountNumber, '123456789012');
    });

    test('should reject invalid account number without calling repository',
        () async {
      final useCase = UpdateDriverBankDetails(repository);

      final result = await useCase(
        const BankAccountUpdate(
          accountHolderName: 'Ravi Kumar',
          accountNumber: '123',
          ifscCode: 'SBIN0001234',
        ),
      );

      expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
      expect(repository.updateBankCalls, 0);
    });

    test('should reject invalid IFSC without calling repository', () async {
      final useCase = UpdateDriverBankDetails(repository);

      final result = await useCase(
        const BankAccountUpdate(
          accountHolderName: 'Ravi Kumar',
          accountNumber: '123456789012',
          ifscCode: 'BAD',
        ),
      );

      expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
      expect(repository.updateBankCalls, 0);
    });
  });

  group('GetDriverDocuments', () {
    test('should return document checklist from repository', () async {
      final useCase = GetDriverDocuments(repository);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      expect(repository.documentsCalls, 1);
      result.fold(
        (_) => fail('expected success'),
        (docs) => expect(docs, hasLength(6)),
      );
    });

    test('should forward NetworkFailure from repository', () async {
      repository.documentsResult = const Left(NetworkFailure());
      final useCase = GetDriverDocuments(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should forward ServerFailure from repository', () async {
      repository.documentsResult = const Left(ServerFailure('boom'));
      final useCase = GetDriverDocuments(repository);

      final result = await useCase();

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });

  group('GetDriverDocumentsByType', () {
    test('should request the given document type', () async {
      final useCase = GetDriverDocumentsByType(repository);

      final result = await useCase(DriverDocumentType.drivingLicence);

      expect(result.isRight(), isTrue);
      expect(repository.lastDocumentType, DriverDocumentType.drivingLicence);
    });

    test('should forward failure from repository', () async {
      repository.documentsByTypeResult =
          const Left(ServerFailure('Unsupported document type'));
      final useCase = GetDriverDocumentsByType(repository);

      final result = await useCase(DriverDocumentType.pan);

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });
}
