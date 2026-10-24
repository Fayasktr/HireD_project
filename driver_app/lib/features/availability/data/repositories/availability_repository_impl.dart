import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Maps remote availability calls to domain failures.
class AvailabilityRepositoryImpl implements AvailabilityRepository {
  const AvailabilityRepositoryImpl({
    required AvailabilityRemoteDataSource remote,
    required TokenManager tokens,
  })  : _remote = remote,
        _tokens = tokens;

  final AvailabilityRemoteDataSource _remote;
  final TokenManager _tokens;

  @override
  Future<Either<Failure, AvailabilityCalendarSnapshot>> getAvailability() async {
    try {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final dto = await _remote.fetchAvailability(accessToken: token);
      return Right(dto.toSnapshot());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on FormatException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, DriverAvailability>> saveUnavailableDates(
    List<DateTime> unavailableDates,
  ) async {
    try {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final dto = await _remote.saveUnavailableDates(
        accessToken: token,
        unavailableDates: [
          for (final date in unavailableDates) AvailabilityDto.toIsoDate(date),
        ],
      );
      return Right(dto.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on FormatException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  Future<String?> _requireAccessToken() async {
    final accessToken = await _tokens.readAccessToken();
    if (accessToken == null || accessToken.isEmpty) return null;
    return accessToken;
  }
}
