import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_onboarding_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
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

/// In-memory onboarding repository for controller / use-case tests.
class FakeDocumentOnboardingRepository
    implements DocumentOnboardingRepository {
  FakeDocumentOnboardingRepository({
    this.uploadResult = const Right(unit),
    this.submitResult = const Right(unit),
  });

  Either<Failure, Unit> uploadResult;
  Either<Failure, Unit> submitResult;
  final Set<DocumentType> uploaded = {};
  bool onboardingCompleted = false;
  final List<DocumentType> uploadOrder = [];
  bool submitCalled = false;

  @override
  Future<Either<Failure, Unit>> uploadDocument({
    required DocumentType type,
    required List<DocumentSideUpload> sides,
  }) async {
    uploadOrder.add(type);
    return uploadResult.fold(Left.new, (_) {
      uploaded.add(type);
      return const Right(unit);
    });
  }

  @override
  Future<Either<Failure, Unit>> submitOnboarding() async {
    submitCalled = true;
    return submitResult;
  }

  @override
  Future<bool> isDocumentUploaded(DocumentType type) async =>
      uploaded.contains(type);

  @override
  Future<bool> isOnboardingCompleted() async => onboardingCompleted;

  @override
  Future<void> markOnboardingCompleted() async {
    onboardingCompleted = true;
  }
}

const validImage = PickedDocumentImage(
  path: '/tmp/licence.jpg',
  name: 'licence.jpg',
  sizeInBytes: 1024,
);

DocumentOnboardingController controllerWith(
  FakeDocumentImageRepository repository, {
  FakeDocumentOnboardingRepository? onboardingRepository,
}) {
  final onboarding =
      onboardingRepository ?? FakeDocumentOnboardingRepository();
  return DocumentOnboardingController(
    pickDocumentImage: PickDocumentImageUseCase(repository),
    submitOnboardingDocuments: SubmitOnboardingDocumentsUseCase(onboarding),
    onboardingRepository: onboarding,
  );
}
