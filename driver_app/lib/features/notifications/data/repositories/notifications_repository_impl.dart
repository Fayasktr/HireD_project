import 'dart:async';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/data/datasources/notifications_remote_datasource.dart';
import 'package:driver_app/features/notifications/data/datasources/notifications_session_reader.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:fpdart/fpdart.dart';

class NotificationsRepositoryImpl implements NotificationsRepository {
  const NotificationsRepositoryImpl({
    required this._remote,
    required this._session,
  });

  final NotificationsRemoteDataSource _remote;
  final NotificationsSessionReader _session;

  @override
  Future<Either<Failure, DriverNotificationPage>> getNotifications({
    int page = 1,
    int limit = 20,
  }) {
    return _guarded(() async {
      final token = await _requireAccessToken();
      return _remote.getNotifications(
        accessToken: token,
        page: page,
        limit: limit,
      );
    });
  }

  @override
  Future<Either<Failure, Unit>> markAsRead(String notificationId) {
    return _guarded(() async {
      final token = await _requireAccessToken();
      await _remote.markAsRead(
        accessToken: token,
        notificationId: notificationId,
      );
      return unit;
    });
  }

  @override
  Future<Either<Failure, int>> markAllAsRead() {
    return _guarded(() async {
      final token = await _requireAccessToken();
      return _remote.markAllAsRead(accessToken: token);
    });
  }

  Future<String> _requireAccessToken() async {
    final token = await _session.readAccessToken();
    if (token == null || token.trim().isEmpty) {
      throw const UnauthorizedException(
        'Session missing. Please sign in again',
      );
    }
    return token;
  }

  Future<Either<Failure, T>> _guarded<T>(Future<T> Function() run) async {
    try {
      return Right(await run());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on TimeoutException catch (e) {
      return Left(NetworkFailure(e.message ?? 'No internet connection'));
    } on FormatException {
      return const Left(ServerFailure('Invalid response from server'));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }
}
