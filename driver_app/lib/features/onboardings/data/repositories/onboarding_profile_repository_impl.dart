import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/utils/document_content_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

class OnboardingProfileRepositoryImpl implements OnboardingProfileRepository {
  OnboardingProfileRepositoryImpl({
    required OnboardingRemoteDataSource remote,
    required OnboardingLocalDataSource local,
    DocumentImageCompressor? compressor,
  })  : _remote = remote,
        _local = local,
        _compressor = compressor ?? DocumentImageCompressorImpl();

  final OnboardingRemoteDataSource _remote;
  final OnboardingLocalDataSource _local;
  final DocumentImageCompressor _compressor;

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    try {
      // Profile-picture APIs require the signed-in driver access token.
      final token = await _requireAccessToken();
      final compressed = await _compressor.compress(image.path);
      final contentType = contentTypeForPath(compressed.path);

      if (!_isAllowedProfilePictureContentType(contentType)) {
        return const Left(
          ValidationFailure(
            'Only JPG, PNG, or WebP images are supported',
          ),
        );
      }

      final uploadSession = await _remote.requestProfilePhotoUploadUrl(
        token: token,
        contentType: contentType,
      );

      await _remote.uploadFileToS3(
        uploadUrl: uploadSession.uploadUrl,
        file: compressed,
        contentType: contentType,
      );

      await _remote.completeProfilePhotoUpload(
        token: token,
        objectKey: uploadSession.objectKey,
      );

      await _local.setProfilePictureUploaded(value: true);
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
  Future<bool> isProfilePictureUploaded() =>
      _local.isProfilePictureUploaded();

  @override
  Future<void> setProfilePictureUploaded({required bool value}) =>
      _local.setProfilePictureUploaded(value: value);

  @override
  Future<String?> readDriverName() async {
    try {
      final token = await _local.readOnBoardingToken();
      if (token == null || token.isEmpty) return null;
      final status = await _remote.getOnboardingStatus(token: token);
      final name = status.entity.name?.trim();
      if (name == null || name.isEmpty) return null;
      return name;
    } catch (_) {
      return null;
    }
  }

  @override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    VehicleDetails details,
  ) async {
    try {
      final token = await _requireToken();
      await _remote.saveVehicleDetails(
        token: token,
        vehicleType: details.vehicleType.apiValue,
        vehicleNumber: details.vehicleNumber,
        vehicleModel: details.vehicleModel,
      );
      await _local.setVehicleDetailsSaved(value: true);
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
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) async {
    try {
      final token = await _requireToken();
      await _remote.saveOperatingLocation(
        token: token,
        district: location.district,
        pincode: location.pincode,
        locality: location.locality,
      );
      await _local.setOperatingLocationSaved(value: true);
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

  Future<String> _requireToken() async {
    final token = await _local.readOnBoardingToken();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException(
        'Onboarding session missing. Please sign in again',
      );
    }
    return token;
  }

  Future<String> _requireAccessToken() async {
    final token = await _local.readAccessToken();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException(
        'Session missing. Please sign in again',
      );
    }
    return token;
  }

  static bool _isAllowedProfilePictureContentType(String contentType) {
    return contentType == 'image/jpeg' ||
        contentType == 'image/png' ||
        contentType == 'image/webp';
  }
}
