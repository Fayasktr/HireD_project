import 'package:driver_app/features/onboardings/data/datasources/document_image_picker_datasource.dart';
import 'package:driver_app/features/onboardings/data/repositories/document_image_repository_impl.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';

/// Builds the object graph for the onboardings feature.
class OnboardingInjector {
  OnboardingInjector._();

  static DocumentOnboardingController createController() {
    final repository = DocumentImageRepositoryImpl(
      DocumentImagePickerDataSourceImpl(),
    );
    return DocumentOnboardingController(
      pickDocumentImage: PickDocumentImageUseCase(repository),
    );
  }
}
