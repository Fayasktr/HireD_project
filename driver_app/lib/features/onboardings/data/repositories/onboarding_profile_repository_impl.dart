import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

class OnboardingProfileRepositoryImpl implements OnboardingProfileRepository {
  const OnboardingProfileRepositoryImpl({
    required this._remote,
    required this._local,
  });

  final OnboardingRemoteDataSource _remote;
  final OnboardingLocalDataSource _local;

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
}
