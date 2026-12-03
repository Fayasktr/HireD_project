import 'dart:io';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/data/models/driver_bank_account_model.dart';
import 'package:driver_app/features/onboardings/data/utils/document_content_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';
import 'package:path/path.dart' as p;

class OnboardingProfileRepositoryImpl implements OnboardingProfileRepository {
  OnboardingProfileRepositoryImpl(
    this._remote,
    this._local, {
    DocumentImageCompressor? compressor,
  }) : _compressor = compressor ?? DocumentImageCompressorImpl();

  final OnboardingRemoteDataSource _remote;
  final OnboardingLocalDataSource _local;
  final DocumentImageCompressor _compressor;

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async {
    try {
      final compressed = await _compressor.compress(image.path);
      final sizeInBytes = await compressed.length();
      return Right(
        PickedDocumentImage(
          path: compressed.path,
          name: p.basename(compressed.path),
          sizeInBytes: sizeInBytes,
        ),
      );
    } on ImagePickException catch (e) {
      return Left(ImagePickFailure(e.message));
    } catch (_) {
      return const Left(ImagePickFailure('Could not compress the image'));
    }
  }

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    try {
      // Onboarding selfie APIs require the short-lived onboarding bearer.
      final token = await _requireOnboardingToken();
      // Prefer the already-compressed selection; compress again if needed.
      final contentType = contentTypeForPath(image.path);
      final File uploadFile;
      final String uploadContentType;

      if (_isAllowedProfilePictureContentType(contentType)) {
        uploadFile = File(image.path);
        uploadContentType = contentType;
      } else {
        final compressed = await _compressor.compress(image.path);
        uploadFile = compressed;
        uploadContentType = contentTypeForPath(compressed.path);
      }

      if (!_isAllowedProfilePictureContentType(uploadContentType)) {
        return const Left(
          ValidationFailure(
            'Only JPG, PNG, or WebP images are supported',
          ),
        );
      }

      final uploadSession = await _remote.requestProfilePhotoUploadUrl(
        token: token,
        contentType: uploadContentType,
      );

      await _remote.uploadFileToS3(
        uploadUrl: uploadSession.uploadUrl,
        file: uploadFile,
        contentType: uploadContentType,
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
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async {
    try {
      final token = await _requireOnboardingToken();
      await _remote.saveResidentialAddress(token: token, address: address);
      await _local.setAddressSubmitted(value: true);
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
  Future<Either<Failure, DriverResidentialAddress>>
      getResidentialAddress() async {
    try {
      final token = await _requireOnboardingToken();
      final model = await _remote.getResidentialAddress(token: token);
      return Right(model.entity);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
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
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) async {
    try {
      final token = await _requireOnboardingToken();
      await _remote.saveVehicleDetails(
        token: token,
        vehicleTypes: capabilities.vehicleTypeApiValues,
        fuelTypes: capabilities.fuelTypeApiValues,
        gearTypes: capabilities.gearTypeApiValues,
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
      final token = await _requireOnboardingToken();
      await _remote.saveOperatingLocation(
        token: token,
        zone: location.zone,
        pincode: location.pincode,
        locality: location.locality,
        regionId: location.regionId,
        regionIds: location.regionIds,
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

  @override
  Future<Either<Failure, Unit>> saveBankDetails(
    DriverBankDetails details,
  ) async {
    try {
      final token = await _requireOnboardingToken();
      final compressed = await _compressor.compress(details.passbookImage.path);
      final contentType = contentTypeForPath(compressed.path);
      final sizeBytes = await compressed.length();

      if (contentType == 'application/octet-stream') {
        return const Left(
          ValidationFailure(
            'Please choose a clear JPG or PNG passbook photo (max 10 MB).',
          ),
        );
      }

      final uploadSession = await _remote.requestBankPassbookUploadUrl(
        token: token,
        contentType: contentType,
      );

      await _remote.uploadFileToS3(
        uploadUrl: uploadSession.uploadUrl,
        file: compressed,
        contentType: contentType,
      );

      await _remote.completeBankPassbookUpload(
        token: token,
        objectKey: uploadSession.objectKey,
        originalFileName: details.passbookImage.name,
        contentType: contentType,
        sizeBytes: sizeBytes,
      );

      await _remote.saveBankDetails(
        token: token,
        accountHolderName: details.accountHolderName,
        accountNumber: details.accountNumber,
        ifscCode: details.ifscCode,
        passbookObjectKey: uploadSession.objectKey,
      );

      await _local.setBankDetailsSaved(value: true);
      return const Right(unit);
    } on UnauthorizedException {
      return const Left(
        UnauthorizedFailure(
          'Your session expired. Please sign in again to continue.',
        ),
      );
    } on ConflictException {
      return const Left(
        ConflictFailure(
          'Bank details can only be updated while your onboarding is still pending.',
        ),
      );
    } on ServerException catch (e) {
      final message = e.message.trim();
      return Left(
        ServerFailure(
          message.isEmpty || message == 'Something went wrong'
              ? 'Could not save your bank details. Please check and try again.'
              : message,
        ),
      );
    } on NetworkException {
      return const Left(
        NetworkFailure(
          'No internet connection. Check your network and try again.',
        ),
      );
    } on ImagePickException {
      return const Left(
        ImagePickFailure(
          'Could not open that photo. Please choose another passbook image.',
        ),
      );
    } catch (_) {
      return const Left(
        ServerFailure(
          'Could not save your bank details. Please check and try again.',
        ),
      );
    }
  }

  @override
  Future<bool> isBankDetailsSaved() => _local.isBankDetailsSaved();

  @override
  Future<void> setBankDetailsSaved({required bool value}) =>
      _local.setBankDetailsSaved(value: value);

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() async {
    try {
      final accessToken = await _local.readAccessToken();
      if (accessToken == null || accessToken.isEmpty) {
        return const Left(
          UnauthorizedFailure(
            'Session missing. Please sign in again',
          ),
        );
      }

      final decoded = await _remote.getBankDetails(accessToken: accessToken);
      return Right(DriverBankAccountModel.fromJson(decoded).toEntity());
    } on UnauthorizedException {
      return const Left(
        UnauthorizedFailure(
          'Your session expired. Please sign in again to continue.',
        ),
      );
    } on ConflictException {
      return const Left(
        ConflictFailure(
          'Bank details can only be updated while your onboarding is still pending.',
        ),
      );
    } on ServerException catch (e) {
      final message = e.message.trim();
      return Left(
        ServerFailure(
          message.isEmpty || message == 'Something went wrong'
              ? 'Could not load your bank details. Please try again.'
              : message,
        ),
      );
    } on NetworkException {
      return const Left(
        NetworkFailure(
          'No internet connection. Check your network and try again.',
        ),
      );
    } catch (_) {
      return const Left(
        ServerFailure(
          'Could not load your bank details. Please try again.',
        ),
      );
    }
  }

  Future<String> _requireOnboardingToken() async {
    final token = await _local.readOnBoardingToken();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException(
        'Onboarding session missing. Please sign in again',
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
