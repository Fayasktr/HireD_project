import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_picker_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:fpdart/fpdart.dart';

/// [DocumentImageRepository] backed by [DocumentImagePickerDataSource].
class DocumentImageRepositoryImpl implements DocumentImageRepository {
  const DocumentImageRepositoryImpl(this._dataSource);

  final DocumentImagePickerDataSource _dataSource;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async {
    try {
      final image = await _dataSource.pickImage(source);
      return Right(image);
    } on PermissionException catch (e) {
      return Left(PermissionFailure(e.message));
    } on ImagePickException catch (e) {
      return Left(ImagePickFailure(e.message));
    } catch (_) {
      return const Left(ImagePickFailure());
    }
  }
}
