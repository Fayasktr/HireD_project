import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/data/repositories/driver_profile_repository_impl.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:flutter_test/flutter_test.dart';

import '../fakes.dart';

void main() {
  late FakeDriverProfileRemoteDataSource remote;
  late FakeTokenManager tokens;
  late DriverProfileRepositoryImpl repository;

  setUp(() {
    remote = FakeDriverProfileRemoteDataSource();
    tokens = FakeTokenManager();
    repository = DriverProfileRepositoryImpl(remote: remote, tokens: tokens);
  });

  group('getPersonalInfo', () {
    test('should return personal info when remote succeeds', () async {
      final result = await repository.getPersonalInfo();

      expect(result.isRight(), isTrue);
      expect(remote.personalInfoCalls, 1);
      expect(remote.lastAccessToken, 'test-access-token');
    });

    test('should return UnauthorizedFailure when access token is missing',
        () async {
      tokens.accessToken = null;

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
      expect(remote.personalInfoCalls, 0);
    });

    test('should return UnauthorizedFailure when access token is empty',
        () async {
      tokens.accessToken = '';

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
      expect(remote.personalInfoCalls, 0);
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.error = networkError('offline');

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
      expect(
        result.fold((f) => f.message, (_) => ''),
        'offline',
      );
    });

    test('should map UnauthorizedException to UnauthorizedFailure', () async {
      remote.error = unauthorizedError();

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
    });

    test('should map NotFoundException to NotFoundFailure', () async {
      remote.error = notFoundError('Driver gone');

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<NotFoundFailure>());
    });

    test('should map ServerException to ServerFailure', () async {
      remote.error = serverError('boom');

      final result = await repository.getPersonalInfo();

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
      expect(result.fold((f) => f.message, (_) => ''), 'boom');
    });
  });

  group('getVehicleProfile', () {
    test('should return vehicle profile when remote succeeds', () async {
      final result = await repository.getVehicleProfile();

      expect(result.isRight(), isTrue);
      expect(remote.vehicleCalls, 1);
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.error = networkError();

      final result = await repository.getVehicleProfile();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should map UnauthorizedException to UnauthorizedFailure', () async {
      remote.error = unauthorizedError();

      final result = await repository.getVehicleProfile();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
    });
  });

  group('getBankDetails', () {
    test('should return masked bank details when remote succeeds', () async {
      final result = await repository.getBankDetails();

      expect(result.isRight(), isTrue);
      expect(remote.bankCalls, 1);
      result.fold(
        (_) => fail('expected success'),
        (bank) {
          expect(bank.accountNumberMasked, 'XXXXXXXX9012');
          expect(bank.ifscCode, 'SBIN0001234');
          expect(bank.passbookImageUrl, isNotNull);
        },
      );
    });

    test('should map NotFoundException to NotFoundFailure', () async {
      remote.error = notFoundError('Bank details missing');

      final result = await repository.getBankDetails();

      expect(result.fold((f) => f, (_) => null), isA<NotFoundFailure>());
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.error = networkError();

      final result = await repository.getBankDetails();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });

  group('updateBankDetails', () {
    const update = BankAccountUpdate(
      accountHolderName: 'Ravi Kumar',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
    );

    test('should PUT then re-GET masked bank details', () async {
      final result = await repository.updateBankDetails(update);

      expect(result.isRight(), isTrue);
      expect(remote.updateBankCalls, 1);
      expect(remote.bankCalls, 1);
      expect(remote.lastUpdatedAccount, '123456789012');
      expect(remote.lastUpdatedIfsc, 'SBIN0001234');
      expect(remote.lastAccessToken, 'test-access-token');
    });

    test('should map ConflictException to ConflictFailure', () async {
      remote.error = conflictError();

      final result = await repository.updateBankDetails(update);

      expect(result.fold((f) => f, (_) => null), isA<ConflictFailure>());
    });
  });

  group('getDocuments', () {
    test('should return documents when remote succeeds', () async {
      final result = await repository.getDocuments();

      expect(result.isRight(), isTrue);
      expect(remote.documentsCalls, 1);
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.error = networkError();

      final result = await repository.getDocuments();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should map ServerException to ServerFailure', () async {
      remote.error = serverError();

      final result = await repository.getDocuments();

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });

  group('getDocumentsByType', () {
    test('should send API document type value to remote', () async {
      final result =
          await repository.getDocumentsByType(DriverDocumentType.aadhaar);

      expect(result.isRight(), isTrue);
      expect(remote.lastDocumentType, 'AADHAAR');
      expect(remote.documentsByTypeCalls, 1);
    });

    test('should map ServerException for unsupported type (422)', () async {
      remote.error = serverError('Unsupported document type');

      final result =
          await repository.getDocumentsByType(DriverDocumentType.pan);

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.error = networkError('timeout');

      final result =
          await repository.getDocumentsByType(DriverDocumentType.pcc);

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });
}
