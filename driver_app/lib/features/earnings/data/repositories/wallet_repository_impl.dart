import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

class WalletRepositoryImpl implements WalletRepository {
  const WalletRepositoryImpl({
    required this._remote,
    required this._session,
  });

  final WalletRemoteDataSource _remote;
  final WalletSessionReader _session;

  @override
  Future<Either<Failure, WalletSummary>> getEarnings({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    throw UnimplementedError(_remote.runtimeType.toString());
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getRecentTransactions({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    throw UnimplementedError(_session.runtimeType.toString());
  }
}
