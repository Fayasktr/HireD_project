import 'dart:async';
import 'dart:io';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/data/models/upload_url_result_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/data/datasources/driver_profile_remote_data_source.dart';
import 'package:driver_app/features/profile/data/models/driver_bank_details_model.dart';
import 'package:driver_app/features/profile/data/models/driver_document_model.dart';
import 'package:driver_app/features/profile/data/models/driver_personal_info_model.dart';
import 'package:driver_app/features/profile/data/models/driver_vehicle_capabilities_model.dart';
import 'package:driver_app/features/profile/data/models/driver_vehicle_profile_model.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

import 'fixtures.dart';

const _sampleResidentialAddress = DriverResidentialAddress(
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

class FakeTokenManager extends TokenManager {
  FakeTokenManager({
    this.accessToken = 'test-access-token',
    this.onboardingToken,
  }) : super(SecureStorageService());

  String? accessToken;
  String? onboardingToken;

  @override
  Future<String?> readAccessToken() async => accessToken;

  @override
  Future<String?> readOnboardingToken() async => onboardingToken;
}

class FakeDriverProfileRepository implements DriverProfileRepository {
  FakeDriverProfileRepository({
    Either<Failure, DriverPersonalInfo>? personalInfoResult,
    Either<Failure, DriverVehicleProfile>? vehicleResult,
    Either<Failure, DriverVehicleCapabilities>? vehicleCapabilitiesResult,
    Either<Failure, DriverBankDetails>? bankResult,
    Either<Failure, List<DriverDocument>>? documentsResult,
    Either<Failure, List<DriverDocument>>? documentsByTypeResult,
  })  : personalInfoResult = personalInfoResult ?? Right(samplePersonalInfo()),
        vehicleResult = vehicleResult ?? Right(sampleVehicleProfile()),
        vehicleCapabilitiesResult = vehicleCapabilitiesResult ??
            Right(sampleVehicleCapabilities()),
        bankResult = bankResult ?? Right(sampleBankDetails()),
        documentsResult = documentsResult ?? Right(sampleDocuments()),
        documentsByTypeResult =
            documentsByTypeResult ?? Right(sampleDocuments().take(1).toList());

  Either<Failure, DriverPersonalInfo> personalInfoResult;
  Either<Failure, DriverVehicleProfile> vehicleResult;
  Either<Failure, DriverVehicleCapabilities> vehicleCapabilitiesResult;
  Either<Failure, Unit> updateVehicleCapabilitiesResult = const Right(unit);
  Either<Failure, Unit> updateLocationResult = const Right(unit);
  Either<Failure, DriverBankDetails> bankResult;
  Either<Failure, DriverBankDetails> updateBankResult =
      Right(sampleBankDetails());
  Either<Failure, List<DriverDocument>> documentsResult;
  Either<Failure, List<DriverDocument>> documentsByTypeResult;
  Either<Failure, String> uploadProfilePictureResult =
      const Right('https://cdn.example/profile.jpg');
  Either<Failure, Unit> uploadDocumentResult = const Right(unit);

  int personalInfoCalls = 0;
  int vehicleCalls = 0;
  int vehicleCapabilitiesCalls = 0;
  int updateVehicleCapabilitiesCalls = 0;
  int updateLocationCalls = 0;
  DriverVehicleCapabilities? lastUpdatedCapabilities;
  String? lastUpdatedZone;
  String? lastUpdatedRegionId;
  List<String> lastUpdatedRegionIds = const [];
  int bankCalls = 0;
  int updateBankCalls = 0;
  BankAccountUpdate? lastBankUpdate;
  int documentsCalls = 0;
  int documentsByTypeCalls = 0;
  DriverDocumentType? lastDocumentType;
  int uploadDocumentCalls = 0;
  DriverDocumentSide? lastUploadedDocumentSide;
  PickedDocumentImage? lastUploadedDocumentImage;
  int uploadProfilePictureCalls = 0;
  PickedDocumentImage? lastUploadedProfilePicture;

  Duration delay = Duration.zero;
  Future<void> Function()? gate;

  Either<Failure, DriverResidentialAddress> addressResult =
      const Right(_sampleResidentialAddress);
  Either<Failure, DriverResidentialAddress> updateAddressResult =
      const Right(_sampleResidentialAddress);
  int addressCalls = 0;
  int updateAddressCalls = 0;
  DriverResidentialAddress? lastUpdatedAddress;

  @override
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo() async {
    personalInfoCalls++;
    await _wait();
    return personalInfoResult;
  }

  @override
  Future<Either<Failure, DriverResidentialAddress>> getAddress() async {
    addressCalls++;
    await _wait();
    return addressResult;
  }

  @override
  Future<Either<Failure, DriverResidentialAddress>> updateAddress(
    DriverResidentialAddress address,
  ) async {
    updateAddressCalls++;
    lastUpdatedAddress = address;
    await _wait();
    return updateAddressResult;
  }

  @override
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile() async {
    vehicleCalls++;
    await _wait();
    return vehicleResult;
  }

  @override
  Future<Either<Failure, DriverVehicleCapabilities>>
      getVehicleCapabilities() async {
    vehicleCapabilitiesCalls++;
    await _wait();
    return vehicleCapabilitiesResult;
  }

  @override
  Future<Either<Failure, Unit>> updateVehicleCapabilities(
    DriverVehicleCapabilities capabilities,
  ) async {
    updateVehicleCapabilitiesCalls++;
    lastUpdatedCapabilities = capabilities;
    await _wait();
    return updateVehicleCapabilitiesResult;
  }

  @override
  Future<Either<Failure, Unit>> updateLocation({
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    updateLocationCalls++;
    lastUpdatedZone = zone;
    lastUpdatedRegionId = regionId;
    lastUpdatedRegionIds = List.unmodifiable(regionIds);
    await _wait();
    return updateLocationResult;
  }

  @override
  Future<Either<Failure, DriverBankDetails>> getBankDetails() async {
    bankCalls++;
    await _wait();
    return bankResult;
  }

  @override
  Future<Either<Failure, DriverBankDetails>> updateBankDetails(
    BankAccountUpdate update,
  ) async {
    updateBankCalls++;
    lastBankUpdate = update;
    await _wait();
    return updateBankResult;
  }

  Either<Failure, Unit> uploadPassbookResult = const Right(unit);
  int uploadPassbookCalls = 0;
  PickedDocumentImage? lastUploadedPassbook;

  @override
  Future<Either<Failure, Unit>> uploadPassbook(
    PickedDocumentImage image,
  ) async {
    uploadPassbookCalls++;
    lastUploadedPassbook = image;
    await _wait();
    return uploadPassbookResult;
  }

  @override
  Future<Either<Failure, List<DriverDocument>>> getDocuments() async {
    documentsCalls++;
    await _wait();
    return documentsResult;
  }

  @override
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  ) async {
    documentsByTypeCalls++;
    lastDocumentType = type;
    await _wait();
    return documentsByTypeResult;
  }

  @override
  Future<Either<Failure, Unit>> uploadDocument({
    required DriverDocumentType documentType,
    required DriverDocumentSide side,
    required PickedDocumentImage image,
  }) async {
    uploadDocumentCalls++;
    lastDocumentType = documentType;
    lastUploadedDocumentSide = side;
    lastUploadedDocumentImage = image;
    await _wait();
    return uploadDocumentResult;
  }

  @override
  Future<Either<Failure, String>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    uploadProfilePictureCalls++;
    lastUploadedProfilePicture = image;
    await _wait();
    return uploadProfilePictureResult;
  }

  Either<Failure, Unit> sendEmailOtpResult = const Right(unit);
  Either<Failure, Unit> verifyEmailOtpResult = const Right(unit);
  Either<Failure, Unit> sendPhoneOtpResult = const Right(unit);
  Either<Failure, Unit> verifyPhoneOtpResult = const Right(unit);
  int sendEmailOtpCalls = 0;
  int verifyEmailOtpCalls = 0;
  String? lastEmailOtpEmail;
  String? lastVerifyEmailOtp;

  @override
  Future<Either<Failure, Unit>> sendEmailUpdateOtp(String email) async {
    sendEmailOtpCalls++;
    lastEmailOtpEmail = email;
    await _wait();
    return sendEmailOtpResult;
  }

  @override
  Future<Either<Failure, Unit>> verifyEmailUpdateOtp({
    required String email,
    required String otp,
  }) async {
    verifyEmailOtpCalls++;
    lastEmailOtpEmail = email;
    lastVerifyEmailOtp = otp;
    await _wait();
    return verifyEmailOtpResult;
  }

  @override
  Future<Either<Failure, Unit>> sendPhoneUpdateOtp(String phone) async {
    await _wait();
    return sendPhoneOtpResult;
  }

  @override
  Future<Either<Failure, Unit>> verifyPhoneUpdateOtp({
    required String phone,
    required String otp,
  }) async {
    await _wait();
    return verifyPhoneOtpResult;
  }

  Either<Failure, Unit> changePasswordResult = const Right(unit);

  @override
  Future<Either<Failure, Unit>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _wait();
    return changePasswordResult;
  }

  Future<void> _wait() async {
    final g = gate;
    if (g != null) await g();
    if (delay > Duration.zero) await Future<void>.delayed(delay);
  }
}

class FakeDriverProfileRemoteDataSource
    implements DriverProfileRemoteDataSource {
  FakeDriverProfileRemoteDataSource({
    this.personalInfo,
    this.vehicleProfile,
    this.documents,
    this.documentsByType,
    this.error,
  });

  DriverPersonalInfoModel? personalInfo;
  DriverVehicleProfileModel? vehicleProfile;
  DriverBankDetailsModel? bankDetails;
  List<DriverDocumentModel>? documents;
  List<DriverDocumentModel>? documentsByType;
  Exception? error;

  int personalInfoCalls = 0;
  int vehicleCalls = 0;
  int bankCalls = 0;
  int updateBankCalls = 0;
  int documentsCalls = 0;
  int documentsByTypeCalls = 0;
  int requestUploadUrlCalls = 0;
  int requestDocumentUploadUrlCalls = 0;
  int completeDocumentUploadCalls = 0;
  int uploadToS3Calls = 0;
  int completeUploadCalls = 0;
  String? lastAccessToken;
  String? lastDocumentType;
  String? lastDocumentSide;
  String? lastDocumentContentType;
  String? lastUpdatedHolder;
  String? lastUpdatedAccount;
  String? lastUpdatedIfsc;
  String? lastProfilePictureContentType;
  String? lastObjectKey;
  String? lastOriginalFileName;
  int? lastSizeBytes;
  String? lastS3ContentType;
  UploadUrlResultModel uploadUrlResult = const UploadUrlResultModel(
    objectKey: 'driver-profile-images/id-1/upload-1',
    uploadUrl: 'https://s3.example/upload',
  );
  String completedProfileImageUrl = 'https://cdn.example/profile.jpg';

  DriverResidentialAddressModel? address;
  int addressCalls = 0;
  int updateAddressCalls = 0;
  DriverResidentialAddress? lastUpdatedAddress;

  @override
  Future<DriverPersonalInfoModel> getPersonalInfo({
    required String accessToken,
  }) async {
    personalInfoCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return personalInfo ??
        DriverPersonalInfoModel.fromJson({
          'data': {
            'id': 'id-1',
            'driverCode': 'DRV-1',
            'fullName': 'Test',
            'email': null,
            'phone': '+910000000000',
            'status': 'ACTIVE',
            'createdAt': '2026-10-01T08:00:00.000Z',
            'updatedAt': '2026-10-01T08:00:00.000Z',
          },
        });
  }

  @override
  Future<DriverResidentialAddressModel> getAddress({
    required String accessToken,
  }) async {
    addressCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return address ??
        const DriverResidentialAddressModel(entity: _sampleResidentialAddress);
  }

  @override
  Future<DriverResidentialAddressModel> updateAddress({
    required String accessToken,
    required DriverResidentialAddress address,
  }) async {
    updateAddressCalls++;
    lastAccessToken = accessToken;
    lastUpdatedAddress = address;
    _throwIfNeeded();
    return DriverResidentialAddressModel(entity: address);
  }

  @override
  Future<DriverVehicleProfileModel> getVehicleProfile({
    required String accessToken,
  }) async {
    vehicleCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return vehicleProfile ??
        DriverVehicleProfileModel.fromJson({
          'data': {
            'location': {
              'zone': null,
              'pincode': null,
              'locality': null,
            },
            'vehicle': {
              'vehicleType': null,
              'vehicleNumber': null,
              'vehicleModel': null,
            },
          },
        });
  }

  DriverVehicleCapabilitiesModel? vehicleCapabilities;
  int vehicleCapabilitiesCalls = 0;
  int updateVehicleCapabilitiesCalls = 0;
  int updateLocationCalls = 0;
  List<String>? lastPatchedVehicleTypes;
  List<String>? lastPatchedFuelTypes;
  List<String>? lastPatchedGearTypes;
  String? lastUpdatedZone;
  String? lastUpdatedRegionId;
  List<String> lastUpdatedRegionIds = const [];

  @override
  Future<DriverVehicleCapabilitiesModel> getVehicleCapabilities({
    required String accessToken,
  }) async {
    vehicleCapabilitiesCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return vehicleCapabilities ??
        const DriverVehicleCapabilitiesModel(
          vehicleTypes: ['CAR'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
        );
  }

  @override
  Future<void> updateVehicleCapabilities({
    required String accessToken,
    List<String>? vehicleTypes,
    List<String>? fuelTypes,
    List<String>? gearTypes,
  }) async {
    updateVehicleCapabilitiesCalls++;
    lastAccessToken = accessToken;
    lastPatchedVehicleTypes = vehicleTypes;
    lastPatchedFuelTypes = fuelTypes;
    lastPatchedGearTypes = gearTypes;
    _throwIfNeeded();
  }

  @override
  Future<void> updateLocation({
    required String accessToken,
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    updateLocationCalls++;
    lastAccessToken = accessToken;
    lastUpdatedZone = zone;
    lastUpdatedRegionId = regionId;
    lastUpdatedRegionIds = List.unmodifiable(regionIds);
    _throwIfNeeded();
  }

  @override
  Future<DriverBankDetailsModel> getBankDetails({
    required String accessToken,
  }) async {
    bankCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return bankDetails ??
        DriverBankDetailsModel.fromJson({
          'data': {
            'accountHolderName': 'Ravi Kumar',
            'accountNumberMasked': 'XXXXXXXX9012',
            'ifscCode': 'SBIN0001234',
            'passbookImageUrl': 'https://signed.example/passbook.jpg',
          },
        });
  }

  @override
  Future<DriverBankDetailsModel> updateBankDetails({
    required String accessToken,
    String? accountHolderName,
    String? accountNumber,
    String? ifscCode,
  }) async {
    updateBankCalls++;
    lastAccessToken = accessToken;
    lastUpdatedHolder = accountHolderName;
    lastUpdatedAccount = accountNumber;
    lastUpdatedIfsc = ifscCode;
    _throwIfNeeded();
    return bankDetails ??
        DriverBankDetailsModel.fromJson({
          'data': {
            'accountHolderName': accountHolderName,
            'accountNumberMasked': 'XXXXXXXX${accountNumber?.substring(
              accountNumber.length > 4 ? accountNumber.length - 4 : 0,
            )}',
            'ifscCode': ifscCode,
            'passbookImageUrl': 'https://signed.example/passbook.jpg',
          },
        });
  }

  int requestBankPassbookUploadUrlCalls = 0;
  int completeBankPassbookUploadCalls = 0;

  @override
  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String accessToken,
    required String contentType,
  }) async {
    requestBankPassbookUploadUrlCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return const UploadUrlResultModel(
      uploadUrl: 'https://s3.example/passbook-put',
      objectKey: 'drivers/id-1/passbook/test.jpg',
    );
  }

  @override
  Future<void> completeBankPassbookUpload({
    required String accessToken,
    required String objectKey,
    required String originalFileName,
    required String contentType,
  }) async {
    completeBankPassbookUploadCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  @override
  Future<List<DriverDocumentModel>> getDocuments({
    required String accessToken,
  }) async {
    documentsCalls++;
    lastAccessToken = accessToken;
    _throwIfNeeded();
    return documents ?? const [];
  }

  @override
  Future<List<DriverDocumentModel>> getDocumentsByType({
    required String accessToken,
    required String documentType,
  }) async {
    documentsByTypeCalls++;
    lastAccessToken = accessToken;
    lastDocumentType = documentType;
    _throwIfNeeded();
    return documentsByType ?? const [];
  }

  @override
  Future<UploadUrlResultModel> requestDocumentUploadUrl({
    required String accessToken,
    required String documentType,
    String? side,
    required String contentType,
  }) async {
    requestDocumentUploadUrlCalls++;
    lastAccessToken = accessToken;
    lastDocumentType = documentType;
    lastDocumentSide = side;
    lastDocumentContentType = contentType;
    _throwIfNeeded();
    return UploadUrlResultModel(
      objectKey:
          'driver-documents/id-1/$documentType/${side ?? 'SINGLE'}/upload-1',
      uploadUrl: 'https://s3.example/document-upload',
      expiresAt: DateTime.utc(2026, 10, 26, 12),
    );
  }

  @override
  Future<void> completeDocumentUpload({
    required String accessToken,
    required String documentType,
    String? side,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  }) async {
    completeDocumentUploadCalls++;
    lastAccessToken = accessToken;
    lastDocumentType = documentType;
    lastDocumentSide = side;
    lastObjectKey = objectKey;
    lastOriginalFileName = originalFileName;
    lastDocumentContentType = contentType;
    lastSizeBytes = sizeBytes;
    _throwIfNeeded();
  }

  @override
  Future<UploadUrlResultModel> requestProfilePictureUploadUrl({
    required String accessToken,
    required String contentType,
  }) async {
    requestUploadUrlCalls++;
    lastAccessToken = accessToken;
    lastProfilePictureContentType = contentType;
    _throwIfNeeded();
    return uploadUrlResult;
  }

  @override
  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  }) async {
    uploadToS3Calls++;
    lastS3ContentType = contentType;
    _throwIfNeeded();
  }

  @override
  Future<String> completeProfilePictureUpload({
    required String accessToken,
    required String objectKey,
  }) async {
    completeUploadCalls++;
    lastAccessToken = accessToken;
    lastObjectKey = objectKey;
    _throwIfNeeded();
    return completedProfileImageUrl;
  }

  @override
  Future<void> sendEmailUpdateOtp({
    required String accessToken,
    required String email,
  }) async {
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  @override
  Future<void> verifyEmailUpdateOtp({
    required String accessToken,
    required String email,
    required String otp,
  }) async {
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  @override
  Future<void> sendPhoneUpdateOtp({
    required String accessToken,
    required String phone,
  }) async {
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  @override
  Future<void> verifyPhoneUpdateOtp({
    required String accessToken,
    required String phone,
    required String otp,
  }) async {
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  @override
  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  }) async {
    lastAccessToken = accessToken;
    _throwIfNeeded();
  }

  void _throwIfNeeded() {
    final e = error;
    if (e != null) throw e;
  }
}

NetworkException networkError([String message = 'No internet connection']) =>
    NetworkException(message);

UnauthorizedException unauthorizedError([String message = 'Session expired']) =>
    UnauthorizedException(message);

NotFoundException notFoundError([String message = 'Not found']) =>
    NotFoundException(message);

ConflictException conflictError([String message = 'Conflict']) =>
    ConflictException(message);

ServerException serverError([String message = 'Something went wrong']) =>
    ServerException(message);

ValidationException validationError([String message = 'Invalid request']) =>
    ValidationException(message);
