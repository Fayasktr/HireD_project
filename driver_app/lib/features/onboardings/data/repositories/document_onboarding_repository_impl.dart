import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/utils/document_content_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_onboarding_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Uploads document sides (compress → upload-url → S3 PUT → complete).
class DocumentOnboardingRepositoryImpl implements DocumentOnboardingRepository {
  const DocumentOnboardingRepositoryImpl({
    required this._remote,
    required this._local,
    required this._compressor,
  });

  final OnboardingRemoteDataSource _remote;
  final OnboardingLocalDataSource _local;
  final DocumentImageCompressor _compressor;

  @override
  Future<Either<Failure, Unit>> uploadDocument({
    required DocumentType type,
    required List<DocumentSideUpload> sides,
  }) async {
    try {
      final token = await _requireToken();
      final apiType = DriverDocumentType.fromDocumentType(type);
      final sendSide = type.sides.length > 1;

      for (final side in sides) {
        final compressed = await _compressor.compress(side.filePath);
        final contentType = contentTypeForPath(compressed.path);
        final sizeBytes = await compressed.length();

        if (contentType == 'application/octet-stream') {
          return const Left(
            ValidationFailure('Only JPG or PNG images are supported'),
          );
        }

        final uploadSession = await _remote.requestUploadUrl(
          token: token,
          documentType: apiType,
          side: sendSide ? side.side : null,
          contentType: contentType,
        );

        await _remote.uploadFileToS3(
          uploadUrl: uploadSession.uploadUrl,
          file: compressed,
          contentType: contentType,
        );

        await _remote.completeUpload(
          token: token,
          documentType: apiType,
          side: sendSide ? side.side : null,
          objectKey: uploadSession.objectKey,
          originalFileName: side.originalFileName,
          contentType: contentType,
          sizeBytes: sizeBytes,
        );
      }

      await _local.setDocumentUploaded(type, value: true);
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on ImagePickException catch (e) {
      return Left(ImagePickFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> submitOnboarding() async {
    try {
      final token = await _requireToken();
      await _remote.submitOnboarding(token: token);
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<bool> isDocumentUploaded(DocumentType type) =>
      _local.isDocumentUploaded(type);

  @override
  Future<bool> isOnboardingCompleted() => _local.isOnboardingCompleted();

  @override
  Future<void> markOnboardingCompleted() async {
    await _local.setOnboardingCompleted(value: true);
    await _local.clearOnBoardingToken();
  }

  Future<String> _requireToken() async {
    final token = await _local.readOnBoardingToken();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException(
        'Onboarding session missing. Please sign in again',
      );
    }
    return token;
  }
}
