import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_picker_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_image_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_onboarding_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/onboarding_profile_repository_impl.dart';
import 'package:driver_app/features/onboardings/data/repositories/onboarding_token_repository_impl.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';

/// Builds the object graph for the onboardings feature.
class OnboardingInjector {
  OnboardingInjector._();

  static final SecureStorageService _storage = SecureStorageService();

  static OnboardingLocalDataSource createLocalDataSource() =>
      OnboardingLocalDataSourceImpl(_storage);

  static OnboardingTokenRepository createTokenRepository() =>
      OnboardingTokenRepositoryImpl(createLocalDataSource());

  static OnboardingProfileRepositoryImpl createProfileRepository() {
    final local = createLocalDataSource();
    return OnboardingProfileRepositoryImpl(
      remote: OnboardingRemoteDataSourceImpl(),
      local: local,
    );
  }

  static SaveVehicleDetailsUseCase createSaveVehicleDetailsUseCase() =>
      SaveVehicleDetailsUseCase(createProfileRepository());

  static SaveOperatingLocationUseCase createSaveOperatingLocationUseCase() =>
      SaveOperatingLocationUseCase(createProfileRepository());

  static DocumentOnboardingController createController() {
    final imageRepository = DocumentImageRepositoryImpl(
      DocumentImagePickerDataSourceImpl(),
    );
    final local = createLocalDataSource();
    final onboardingRepository = DocumentOnboardingRepositoryImpl(
      remote: OnboardingRemoteDataSourceImpl(),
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
