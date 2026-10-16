import 'dart:async';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

class WalletRepositoryImpl implements WalletRepository {
  const WalletRepositoryImpl({required this._remote, required this._session});

  final WalletRemoteDataSource _remote;
  final WalletSessionReader _session;

  @override
  Future<Either<Failure, WalletSnapshot>> getWallet({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    try {
      final accessToken = await _session.readAccessToken();
      if (accessToken == null || accessToken.trim().isEmpty) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }

      final response = await _remote.getTransactions(
        accessToken: accessToken,
        fromUtc: fromUtc,
        toUtc: toUtc,
      );
      return Right(response.snapshot);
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
