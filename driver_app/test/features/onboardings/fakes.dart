import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:fpdart/fpdart.dart';

/// Repository returning a preset result and recording the requested source.
class FakeDocumentImageRepository implements DocumentImageRepository {
  FakeDocumentImageRepository(this.result);

  Either<Failure, PickedDocumentImage?> result;
  ImagePickSource? lastSource;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async {
    lastSource = source;
    return result;
  }
}

const validImage = PickedDocumentImage(
  path: '/tmp/licence.jpg',
  name: 'licence.jpg',
  sizeInBytes: 1024,
);

DocumentOnboardingController controllerWith(
  FakeDocumentImageRepository repository,
) {
  return DocumentOnboardingController(
    pickDocumentImage: PickDocumentImageUseCase(repository),
  );
}
