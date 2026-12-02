import 'package:driver_app/core/network/refreshing_http_client.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/profile/data/datasources/driver_profile_remote_data_source.dart';
import 'package:driver_app/features/profile/data/repositories/driver_profile_repository_impl.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_picker_datasource.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_image_repository_impl.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_address.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_address.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_passbook.dart';
import 'package:driver_app/features/profile/domain/usecases/change_driver_password.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_profile_picture.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_location.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_document.dart';
import 'package:driver_app/features/profile/presentation/controllers/address_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_picture_update_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:http/http.dart' as http;

/// Builds the object graph for Profile read APIs.
class ProfileInjector {
  ProfileInjector._();

  static final SecureStorageService _storage = SecureStorageService();
  static final TokenManager _tokens = TokenManager(_storage);
  static http.Client? _apiClient;
  static DriverProfileRepository? _repository;

  static TokenManager createTokenManager() => _tokens;

  /// Shared API client with 401 → refresh → retry.
  static http.Client createApiClient() {
    return _apiClient ??= RefreshingHttpClient(tokens: _tokens);
  }

  static DriverProfileRemoteDataSource createRemoteDataSource() =>
      DriverProfileRemoteDataSourceImpl(client: createApiClient());

  static DriverProfileRepository createRepository() {
    return _repository ??= DriverProfileRepositoryImpl(
      remote: createRemoteDataSource(),
      tokens: _tokens,
      onboardingRemote: OnboardingInjector.createRemoteDataSource(),
    );
  }

  /// Clears cached repository (e.g. in tests).
  static void reset() {
    _repository = null;
    _apiClient = null;
  }

  static GetDriverPersonalInfo createGetDriverPersonalInfo() =>
      GetDriverPersonalInfo(createRepository());

  static GetDriverAddress createGetDriverAddress() =>
      GetDriverAddress(createRepository());

  static UpdateDriverAddress createUpdateDriverAddress() =>
      UpdateDriverAddress(createRepository());

  static GetDriverVehicleProfile createGetDriverVehicleProfile() =>
      GetDriverVehicleProfile(createRepository());

  static GetDriverVehicleCapabilities createGetDriverVehicleCapabilities() =>
      GetDriverVehicleCapabilities(createRepository());

  static UpdateDriverVehicleCapabilities
      createUpdateDriverVehicleCapabilities() =>
          UpdateDriverVehicleCapabilities(createRepository());

  static UpdateDriverLocation createUpdateDriverLocation() =>
      UpdateDriverLocation(createRepository());

  static GetDriverBankDetails createGetDriverBankDetails() =>
      GetDriverBankDetails(createRepository());

  static UpdateDriverBankDetails createUpdateDriverBankDetails() =>
      UpdateDriverBankDetails(createRepository());

  static PickDocumentImageUseCase createPickDocumentImageUseCase() =>
      PickDocumentImageUseCase(
        DocumentImageRepositoryImpl(DocumentImagePickerDataSourceImpl()),
      );

  static GetDriverDocuments createGetDriverDocuments() =>
      GetDriverDocuments(createRepository());

  static GetDriverDocumentsByType createGetDriverDocumentsByType() =>
      GetDriverDocumentsByType(createRepository());

  static UploadDriverDocument createUploadDriverDocument() =>
      UploadDriverDocument(createRepository());

  static PersonalInfoController createPersonalInfoController() =>
      PersonalInfoController(createGetDriverPersonalInfo());

  static AddressDetailsController createAddressDetailsController({
    bool? canEdit,
  }) =>
      AddressDetailsController(
        getAddress: createGetDriverAddress(),
        updateAddress: createUpdateDriverAddress(),
        canEdit: canEdit ?? true,
      );

  static VehicleProfileController createVehicleProfileController({
    bool? canEdit,
  }) =>
      VehicleProfileController(
        getVehicleProfile: createGetDriverVehicleProfile(),
        getVehicleCapabilities: createGetDriverVehicleCapabilities(),
        updateVehicleCapabilities: createUpdateDriverVehicleCapabilities(),
        updateLocation: createUpdateDriverLocation(),
        canEdit: canEdit ?? true,
        officeZonesDataSource:
            OnboardingInjector.createOfficeZonesDataSource(),
      );

  static UploadDriverPassbook createUploadDriverPassbook() =>
      UploadDriverPassbook(createRepository());

  static BankDetailsController createBankDetailsController() =>
      BankDetailsController(
        createGetDriverBankDetails(),
        createUpdateDriverBankDetails(),
        createPickDocumentImageUseCase(),
        uploadPassbook: createUploadDriverPassbook(),
      );

  static ProfileDocumentsController createProfileDocumentsController() =>
      ProfileDocumentsController(
        getDocuments: createGetDriverDocuments(),
        getDocumentsByType: createGetDriverDocumentsByType(),
      );

  static UpdateDriverProfilePicture createUpdateDriverProfilePicture() =>
      UpdateDriverProfilePicture(createRepository());

  static ProfilePictureUpdateController
      createProfilePictureUpdateController() {
    return ProfilePictureUpdateController(
      images: DocumentImageRepositoryImpl(DocumentImagePickerDataSourceImpl()),
      updateProfilePicture: createUpdateDriverProfilePicture(),
    );
  }

  static UpdateDriverContact createUpdateDriverContact() =>
      UpdateDriverContact(createRepository());

  static ChangeDriverPassword createChangeDriverPassword() =>
      ChangeDriverPassword(createRepository());
}
