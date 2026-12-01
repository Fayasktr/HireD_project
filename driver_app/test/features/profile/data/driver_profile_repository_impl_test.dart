import 'dart:io';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/data/repositories/driver_profile_repository_impl.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/shared/auth/domain/driver_session_context.dart';
import 'package:flutter_test/flutter_test.dart';

import '../fakes.dart';
import 'fake_onboarding_remote.dart';

class _PassthroughCompressor implements DocumentImageCompressor {
  @override
  Future<File> compress(String sourcePath) async => File(sourcePath);
}

void main() {
  late FakeDriverProfileRemoteDataSource remote;
  late FakeOnboardingRemoteDataSource onboardingRemote;
  late FakeTokenManager tokens;
  late DriverProfileRepositoryImpl repository;
  late Directory tempDir;
  late File jpegFile;

  setUp(() async {
    DriverSessionContext.clear();
    remote = FakeDriverProfileRemoteDataSource();
    onboardingRemote = FakeOnboardingRemoteDataSource();
    tokens = FakeTokenManager();
    repository = DriverProfileRepositoryImpl(
      remote: remote,
      tokens: tokens,
      onboardingRemote: onboardingRemote,
      compressor: _PassthroughCompressor(),
    );
    tempDir = await Directory.systemTemp.createTemp('doc_upload_');
    jpegFile = File('${tempDir.path}/pan.jpg')
      ..writeAsBytesSync(List<int>.filled(128, 1));
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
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

  group('updateLocation', () {
    test('should PUT location through remote when token is present', () async {
      final result = await repository.updateLocation(
        zone: 'Kochi',
        regionId: '22222222-2222-4222-8222-222222222222',
      );

      expect(result.isRight(), isTrue);
      expect(remote.updateLocationCalls, 1);
      expect(remote.lastUpdatedZone, 'Kochi');
      expect(
        remote.lastUpdatedRegionId,
        '22222222-2222-4222-8222-222222222222',
      );
    });

    test('should map ValidationException to ValidationFailure', () async {
      remote.error = validationError('Selected region is invalid');

      final result = await repository.updateLocation(zone: 'Kochi');

      expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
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

  group('uploadDocument', () {
    test('should request upload-url, PUT to S3, then complete', () async {
      final image = PickedDocumentImage(
        path: jpegFile.path,
        name: 'pan.jpg',
        sizeInBytes: await jpegFile.length(),
      );

      final result = await repository.uploadDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        image: image,
      );

      expect(result.isRight(), isTrue);
      expect(remote.requestDocumentUploadUrlCalls, 1);
      expect(remote.uploadToS3Calls, 1);
      expect(remote.completeDocumentUploadCalls, 1);
      expect(remote.lastDocumentType, 'PAN');
      expect(remote.lastDocumentSide, isNull);
      expect(remote.lastDocumentContentType, 'image/jpeg');
      expect(remote.lastOriginalFileName, 'pan.jpg');
      expect(remote.lastAccessToken, 'test-access-token');
    });

    test('should send FRONT side for two-sided documents', () async {
      final image = PickedDocumentImage(
        path: jpegFile.path,
        name: 'aadhaar-front.jpg',
        sizeInBytes: await jpegFile.length(),
      );

      final result = await repository.uploadDocument(
        documentType: DriverDocumentType.aadhaar,
        side: DriverDocumentSide.front,
        image: image,
      );

      expect(result.isRight(), isTrue);
      expect(remote.lastDocumentType, 'AADHAAR');
      expect(remote.lastDocumentSide, 'FRONT');
    });

    test('should map ConflictException to ConflictFailure', () async {
      remote.error = conflictError('Only missing or rejected');
      final image = PickedDocumentImage(
        path: jpegFile.path,
        name: 'pan.jpg',
        sizeInBytes: await jpegFile.length(),
      );

      final result = await repository.uploadDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        image: image,
      );

      expect(result.fold((f) => f, (_) => null), isA<ConflictFailure>());
    });

    test('should reject non jpeg/png content types', () async {
      final gif = File('${tempDir.path}/doc.gif')
        ..writeAsBytesSync(List<int>.filled(32, 2));
      final image = PickedDocumentImage(
        path: gif.path,
        name: 'doc.gif',
        sizeInBytes: await gif.length(),
      );

      final result = await repository.uploadDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        image: image,
      );

      expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
      expect(remote.requestDocumentUploadUrlCalls, 0);
    });

    test('should return UnauthorizedFailure when access token is missing',
        () async {
      tokens.accessToken = null;
      final image = PickedDocumentImage(
        path: jpegFile.path,
        name: 'pan.jpg',
        sizeInBytes: await jpegFile.length(),
      );

      final result = await repository.uploadDocument(
        documentType: DriverDocumentType.pan,
        side: DriverDocumentSide.single,
        image: image,
      );

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
      expect(remote.requestDocumentUploadUrlCalls, 0);
    });
  });

  group('pending onboarding profile routing', () {
    setUp(() {
      DriverSessionContext.updateStatus('PENDING_ONBOARDING');
      tokens.onboardingToken = 'test-onboarding-token';
      onboardingRemote.address = const DriverResidentialAddressModel(
        entity: DriverResidentialAddress(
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
        ),
      );
    });

    tearDown(DriverSessionContext.clear);

    test('getAddress uses onboarding endpoint', () async {
      final result = await repository.getAddress();

      expect(result.isRight(), isTrue);
      expect(onboardingRemote.getAddressCalls, 1);
      expect(onboardingRemote.lastToken, 'test-onboarding-token');
      expect(remote.addressCalls, 0);
    });

    test('updateAddress uses onboarding endpoint', () async {
      final address = onboardingRemote.address!.entity;
      final result = await repository.updateAddress(address);

      expect(result.isRight(), isTrue);
      expect(onboardingRemote.saveAddressCalls, 1);
      expect(remote.updateAddressCalls, 0);
    });

    test('getVehicleCapabilities uses operational-details', () async {
      final result = await repository.getVehicleCapabilities();

      expect(result.isRight(), isTrue);
      expect(onboardingRemote.operationalDetailsCalls, 1);
      expect(remote.vehicleCapabilitiesCalls, 0);
      result.fold((_) => fail('expected capabilities'), (caps) {
        expect(caps.vehicleTypes, contains(VehicleType.car));
        expect(caps.fuelTypes, contains(FuelType.fuel));
        expect(caps.gearTypes, contains(GearType.manual));
      });
    });

    test('updateLocation uses onboarding endpoint', () async {
      final result = await repository.updateLocation(
        zone: 'Kochi',
        regionId: 'reg-1',
        regionIds: const ['reg-1', 'reg-2'],
      );

      expect(result.isRight(), isTrue);
      expect(onboardingRemote.saveLocationCalls, 1);
      expect(onboardingRemote.lastRegionIds, ['reg-1', 'reg-2']);
      expect(remote.updateLocationCalls, 0);
    });

    test('updateVehicleCapabilities uses onboarding endpoint', () async {
      final result = await repository.updateVehicleCapabilities(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car},
          fuelTypes: {FuelType.fuel},
          gearTypes: {GearType.manual},
        ),
      );

      expect(result.isRight(), isTrue);
      expect(onboardingRemote.saveVehicleCalls, 1);
      expect(remote.updateVehicleCapabilitiesCalls, 0);
    });

    test('PENDING_REVIEW blocks address mutations', () async {
      DriverSessionContext.updateStatus('PENDING_REVIEW');
      final address = onboardingRemote.address!.entity;

      final result = await repository.updateAddress(address);

      expect(result.fold((f) => f, (_) => null), isA<ConflictFailure>());
      expect(onboardingRemote.saveAddressCalls, 0);
    });
  });
}
