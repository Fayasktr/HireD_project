import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/online_status/data/datasources/online_status_remote_datasource.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:fpdart/fpdart.dart';

class OnlineStatusRepositoryImpl implements OnlineStatusRepository {
  const OnlineStatusRepositoryImpl({
    required OnlineStatusRemoteDataSource remote,
    required TokenManager tokens,
  })  : _remote = remote,
        _tokens = tokens;

  final OnlineStatusRemoteDataSource _remote;
  final TokenManager _tokens;

  @override
  Future<Either<Failure, DriverOnlineStatus>> getOnlineStatus() async {
    return _guard(() async {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final status = await _remote.fetchOnlineStatus(accessToken: token);
      return Right(status);
    });
  }

  @override
  Future<Either<Failure, DriverOnlineStatus>> updateOnlineStatus({
    required bool isOnline,
  }) async {
    return _guard(() async {
      final token = await _requireAccessToken();
      if (token == null) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final status = await _remote.updateOnlineStatus(
        accessToken: token,
        isOnline: isOnline,
      );
      return Right(status);
    });
  }

  Future<Either<Failure, DriverOnlineStatus>> _guard(
    Future<Either<Failure, DriverOnlineStatus>> Function() run,
  ) async {
    try {
      return await run();
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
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
