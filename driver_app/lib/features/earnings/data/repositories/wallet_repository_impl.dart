import 'dart:async';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

class WalletRepositoryImpl implements WalletRepository {
  const WalletRepositoryImpl({required this._remote, required this._session});

  final WalletRemoteDataSource _remote;
  final WalletSessionReader _session;

  @override
  Future<Either<Failure, WalletSummary>> getEarnings() {
    return _guarded(() async {
      final accessToken = await _requireAccessToken();
      final response = await _remote.getEarnings(accessToken: accessToken);
      return response.summary;
    });
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getMonthTransactions() {
    return _guarded(() async {
      final accessToken = await _requireAccessToken();
      final response = await _remote.getMonthTransactions(
        accessToken: accessToken,
      );
      return response.transactions;
    });
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getTransactionsInRange({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    return _guarded(() async {
      final accessToken = await _requireAccessToken();
      final response = await _remote.getTransactionsInRange(
        accessToken: accessToken,
        fromUtc: fromUtc,
        toUtc: toUtc,
      );
      return response.transactions;
    });
  }

  Future<String> _requireAccessToken() async {
    final accessToken = await _session.readAccessToken();
    if (accessToken == null || accessToken.trim().isEmpty) {
      throw const UnauthorizedException(
        'Session missing. Please sign in again',
      );
    }
    return accessToken;
  }

  Future<Either<Failure, T>> _guarded<T>(Future<T> Function() run) async {
    try {
      return Right(await run());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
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
