import 'package:driver_app/core/network/refreshing_http_client.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_picker_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_image_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_onboarding_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/onboarding_profile_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/onboarding_token_repository_impl.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/get_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/profile_picture_controller.dart';
import 'package:http/http.dart' as http;

/// Builds the object graph for the onboardings feature.
class OnboardingInjector {
  OnboardingInjector._();

  static final SecureStorageService _storage = SecureStorageService();
  static final TokenManager _tokens = TokenManager(_storage);
  static http.Client? _apiClient;

  static TokenManager createTokenManager() => _tokens;

  static OnboardingLocalDataSource createLocalDataSource() =>
      OnboardingLocalDataSourceImpl(_storage, tokenManager: _tokens);

  /// Shared API client with 401 → refresh → retry.
  static http.Client createApiClient() {
    return _apiClient ??= RefreshingHttpClient(tokens: _tokens);
  }

  static OnboardingRemoteDataSource createRemoteDataSource() =>
      OnboardingRemoteDataSourceImpl(client: createApiClient());

  static OnboardingTokenRepository createTokenRepository() =>
      OnboardingTokenRepositoryImpl(createLocalDataSource());

  static OnboardingProfileRepositoryImpl createProfileRepository() {
    final local = createLocalDataSource();
    return OnboardingProfileRepositoryImpl(
      createRemoteDataSource(),
      local,
    );
  }

  static SaveVehicleDetailsUseCase createSaveVehicleDetailsUseCase() =>
      SaveVehicleDetailsUseCase(createProfileRepository());

  static SaveOperatingLocationUseCase createSaveOperatingLocationUseCase() =>
      SaveOperatingLocationUseCase(createProfileRepository());

  static UploadProfilePictureUseCase createUploadProfilePictureUseCase() =>
      UploadProfilePictureUseCase(createProfileRepository());

  static ResolveProfileDriverNameUseCase createResolveProfileDriverNameUseCase() =>
      ResolveProfileDriverNameUseCase(createProfileRepository());

  static ProfilePictureController createProfilePictureController({
    String? initialDriverName,
  }) {
    final imageRepository = DocumentImageRepositoryImpl(
      DocumentImagePickerDataSourceImpl(),
    );
    final profileRepository = createProfileRepository();
    return ProfilePictureController(
      pickDocumentImage: PickDocumentImageUseCase(imageRepository),
      uploadProfilePicture: UploadProfilePictureUseCase(profileRepository),
      resolveDriverName: ResolveProfileDriverNameUseCase(profileRepository),
      initialDriverName: initialDriverName,
  static SaveBankDetailsUseCase createSaveBankDetailsUseCase() =>
      SaveBankDetailsUseCase(createProfileRepository());

  static GetBankDetailsUseCase createGetBankDetailsUseCase() =>
      GetBankDetailsUseCase(createProfileRepository());

  static BankDetailsController createBankDetailsController() {
    final imageRepository = DocumentImageRepositoryImpl(
      DocumentImagePickerDataSourceImpl(),
    );
    return BankDetailsController(
      PickDocumentImageUseCase(imageRepository),
      createSaveBankDetailsUseCase(),
    );
  }

  static DocumentOnboardingController createController() {
    final imageRepository = DocumentImageRepositoryImpl(
      DocumentImagePickerDataSourceImpl(),
    );
    final local = createLocalDataSource();
    final onboardingRepository = DocumentOnboardingRepositoryImpl(
      remote: createRemoteDataSource(),
      local: local,
      compressor: DocumentImageCompressorImpl(),
    );

    return DocumentOnboardingController(
      pickDocumentImage: PickDocumentImageUseCase(imageRepository),
      submitOnboardingDocuments:
          SubmitOnboardingDocumentsUseCase(onboardingRepository),
      onboardingRepository: onboardingRepository,
    );
  }
}
