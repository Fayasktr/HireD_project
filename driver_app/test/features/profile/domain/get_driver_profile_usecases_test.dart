import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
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
          expect(profile.location.district, isNull);
          expect(profile.vehicle.vehicleType, isNull);
          expect(profile.vehicle.vehicleNumber, isNull);
        },
      );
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
