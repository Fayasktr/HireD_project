import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/onboardings/data/datasources/document_image_compressor.dart';
import 'package:driver_app/features/onboardings/data/utils/document_content_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/data/datasources/driver_profile_remote_data_source.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

class DriverProfileRepositoryImpl implements DriverProfileRepository {
  DriverProfileRepositoryImpl({
    required this.remote,
    required this.tokens,
    DocumentImageCompressor? compressor,
  }) : _compressor = compressor ?? DocumentImageCompressorImpl();

  final DriverProfileRemoteDataSource remote;
  final TokenManager tokens;
  final DocumentImageCompressor _compressor;

  @override
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo() async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getPersonalInfo(accessToken: accessToken);
      return Right(model.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, DriverResidentialAddress>> getAddress() async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getAddress(accessToken: accessToken);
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
  Future<Either<Failure, DriverResidentialAddress>> updateAddress(
    DriverResidentialAddress address,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.updateAddress(
        accessToken: accessToken,
        address: address,
      );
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
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile() async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getVehicleProfile(accessToken: accessToken);
      return Right(model.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, DriverVehicleCapabilities>>
      getVehicleCapabilities() async {
    try {
      final accessToken = await _requireAccessToken();
      final model =
          await remote.getVehicleCapabilities(accessToken: accessToken);
      return Right(model.toEntity());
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
  Future<Either<Failure, Unit>> updateVehicleCapabilities(
    DriverVehicleCapabilities capabilities,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.updateVehicleCapabilities(
        accessToken: accessToken,
        vehicleTypes: capabilities.vehicleTypeApiValues,
        fuelTypes: capabilities.fuelTypeApiValues,
        gearTypes: capabilities.gearTypeApiValues,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> updateLocation({
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.updateLocation(
        accessToken: accessToken,
        zone: zone,
        regionId: regionId,
        regionIds: regionIds,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, DriverBankDetails>> getBankDetails() async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getBankDetails(accessToken: accessToken);
      return Right(model.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, DriverBankDetails>> updateBankDetails(
    BankAccountUpdate update,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.updateBankDetails(
        accessToken: accessToken,
        accountHolderName: update.accountHolderName,
        accountNumber: update.accountNumber,
        ifscCode: update.ifscCode,
      );
      // Re-fetch so the UI shows the server-masked account number + passbook URL.
      final model = await remote.getBankDetails(accessToken: accessToken);
      return Right(model.toEntity());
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
  Future<Either<Failure, List<DriverDocument>>> getDocuments() async {
    try {
      final accessToken = await _requireAccessToken();
      final models = await remote.getDocuments(accessToken: accessToken);
      return Right(
        models.map((m) => m.toEntity()).toList(growable: false),
      );
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      final models = await remote.getDocumentsByType(
        accessToken: accessToken,
        documentType: type.apiValue,
      );
      return Right(
        models.map((m) => m.toEntity()).toList(growable: false),
      );
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> uploadDocument({
    required DriverDocumentType documentType,
    required DriverDocumentSide side,
    required PickedDocumentImage image,
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      final compressed = await _compressor.compress(image.path);
      final contentType = contentTypeForPath(compressed.path);
      final sizeBytes = await compressed.length();

      if (contentType != 'image/jpeg' && contentType != 'image/png') {
        return const Left(
          ValidationFailure('Only JPG or PNG images are supported'),
        );
      }
      if (sizeBytes <= 0 || sizeBytes > 10 * 1024 * 1024) {
        return const Left(
          ValidationFailure('Document must be between 1 byte and 10 MB'),
        );
      }

      final sendSide = side != DriverDocumentSide.single;
      final session = await remote.requestDocumentUploadUrl(
        accessToken: accessToken,
        documentType: documentType.apiValue,
        side: sendSide ? side.apiValue : null,
        contentType: contentType,
      );

      await remote.uploadFileToS3(
        uploadUrl: session.uploadUrl,
        file: compressed,
        contentType: contentType,
      );

      await remote.completeDocumentUpload(
        accessToken: accessToken,
        documentType: documentType.apiValue,
        side: sendSide ? side.apiValue : null,
        objectKey: session.objectKey,
        originalFileName: image.name,
        contentType: contentType,
        sizeBytes: sizeBytes,
      );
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
  Future<Either<Failure, String>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      final compressed = await _compressor.compress(image.path);
      final contentType = contentTypeForPath(compressed.path);

      if (contentType != 'image/jpeg' &&
          contentType != 'image/png' &&
          contentType != 'image/webp') {
        return const Left(
          ValidationFailure('Only JPG, PNG, or WebP images are supported'),
        );
      }

      final sizeBytes = await compressed.length();
      if (sizeBytes > 5 * 1024 * 1024) {
        return const Left(
          ValidationFailure('Image is too large. Max 5 MB'),
        );
      }

      final session = await remote.requestProfilePictureUploadUrl(
        accessToken: accessToken,
        contentType: contentType,
      );

      await remote.uploadFileToS3(
        uploadUrl: session.uploadUrl,
        file: compressed,
        contentType: contentType,
      );

      final url = await remote.completeProfilePictureUpload(
        accessToken: accessToken,
        objectKey: session.objectKey,
      );
      return Right(url);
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
  Future<Either<Failure, Unit>> sendEmailUpdateOtp(String email) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.sendEmailUpdateOtp(
        accessToken: accessToken,
        email: email,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> verifyEmailUpdateOtp({
    required String email,
    required String otp,
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.verifyEmailUpdateOtp(
        accessToken: accessToken,
        email: email,
        otp: otp,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> sendPhoneUpdateOtp(String phone) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.sendPhoneUpdateOtp(
        accessToken: accessToken,
        phone: phone,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> verifyPhoneUpdateOtp({
    required String phone,
    required String otp,
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.verifyPhoneUpdateOtp(
        accessToken: accessToken,
        phone: phone,
        otp: otp,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      await remote.changePassword(
        accessToken: accessToken,
        currentPassword: currentPassword,
        newPassword: newPassword,
      );
      return const Right(unit);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ValidationException catch (e) {
      return Left(ValidationFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  Future<String> _requireAccessToken() async {
    final accessToken = await tokens.readAccessToken();
    if (accessToken != null && accessToken.isNotEmpty) {
      return accessToken;
    }
    final onboardingToken = await tokens.readOnboardingToken();
    if (onboardingToken != null && onboardingToken.isNotEmpty) {
      return onboardingToken;
    }
    throw const UnauthorizedException(
      'Session missing. Please sign in again',
    );
  }
}
