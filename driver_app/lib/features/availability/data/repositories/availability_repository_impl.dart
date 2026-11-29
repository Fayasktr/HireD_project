import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/availability/data/cache/availability_duty_cache.dart';
import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Maps remote availability calls to domain failures.
class AvailabilityRepositoryImpl implements AvailabilityRepository {
  const AvailabilityRepositoryImpl(
    this._remote,
    this._tokens,
  );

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
      await AvailabilityDutyCache.saveDto(dto);
      return Right(dto.toSnapshot());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NetworkException catch (e) {
      final cached = AvailabilityDutyCache.readSnapshot();
      if (cached != null) return Right(cached);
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
  Future<Either<Failure, LeaveRequestRecord>> confirmAvailability({
    DateTime? forDate,
  }) async {
    try {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final dto = await _remote.confirmAvailability(
        accessToken: token,
        forDate: forDate == null ? null : AvailabilityDto.toIsoDate(forDate),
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

  @override
  Future<Either<Failure, LeaveRequestRecord>> submitLeaveRequest({
    DateTime? forDate,
    String? reason,
  }) async {
    try {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final dto = await _remote.submitLeaveRequest(
        accessToken: token,
        forDate: forDate == null ? null : AvailabilityDto.toIsoDate(forDate),
        reason: reason,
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
