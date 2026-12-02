import 'dart:io';

import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/data/models/onboarding_status_model.dart';
import 'package:driver_app/features/onboardings/data/models/upload_url_result_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';

/// Minimal onboarding remote stub for profile repository routing tests.
class FakeOnboardingRemoteDataSource implements OnboardingRemoteDataSource {
  DriverResidentialAddressModel? address;
  Map<String, dynamic> operationalDetails = const {
    'zone': 'Kochi',
    'regionId': 'reg-1',
    'regionIds': ['reg-1'],
    'vehicleTypes': ['CAR'],
    'fuelTypes': ['FUEL'],
    'gearTypes': ['MANUAL'],
  };

  int getAddressCalls = 0;
  int saveAddressCalls = 0;
  int operationalDetailsCalls = 0;
  int saveVehicleCalls = 0;
  int saveLocationCalls = 0;
  String? lastToken;
  List<String>? lastRegionIds;

  @override
  Future<DriverResidentialAddressModel> getResidentialAddress({
    required String token,
  }) async {
    getAddressCalls += 1;
    lastToken = token;
    final value = address;
    if (value == null) {
      throw StateError('Fake onboarding address not configured');
    }
    return value;
  }

  @override
  Future<DriverResidentialAddressModel> saveResidentialAddress({
    required String token,
    required DriverResidentialAddress address,
  }) async {
    saveAddressCalls += 1;
    lastToken = token;
    final model = DriverResidentialAddressModel(entity: address);
    this.address = model;
    return model;
  }

  @override
  Future<Map<String, dynamic>> getOperationalDetails({
    required String token,
  }) async {
    operationalDetailsCalls += 1;
    lastToken = token;
    return operationalDetails;
  }

  @override
  Future<void> saveVehicleDetails({
    required String token,
    required List<String> vehicleTypes,
    required List<String> fuelTypes,
    required List<String> gearTypes,
  }) async {
    saveVehicleCalls += 1;
    lastToken = token;
  }

  @override
  Future<void> saveOperatingLocation({
    required String token,
    required String zone,
    String pincode = '',
    String? locality,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    saveLocationCalls += 1;
    lastToken = token;
    lastRegionIds = regionIds;
  }

  @override
  Future<UploadUrlResultModel> requestUploadUrl({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String contentType,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> completeUpload({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> submitOnboarding({required String token}) =>
      throw UnimplementedError();

  @override
  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String token,
    required String contentType,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> completeBankPassbookUpload({
    required String token,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  }) =>
      throw UnimplementedError();

  @override
  Future<void> saveBankDetails({
    required String token,
    required String accountHolderName,
    required String accountNumber,
    required String ifscCode,
    required String passbookObjectKey,
  }) =>
      throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> getBankDetails({
    required String accessToken,
  }) =>
      throw UnimplementedError();

  @override
  Future<UploadUrlResultModel> requestProfilePhotoUploadUrl({
    required String token,
    required String contentType,
  }) =>
      throw UnimplementedError();

  @override
  Future<String?> completeProfilePhotoUpload({
    required String token,
    required String objectKey,
  }) =>
      throw UnimplementedError();

  @override
  Future<OnboardingStatusModel> getOnboardingStatus({
    required String token,
  }) =>
      throw UnimplementedError();
}
