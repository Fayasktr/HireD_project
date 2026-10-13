import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads this month's totals and recent credits for the signed-in driver.
class LoadDriverWalletUseCase {
  const LoadDriverWalletUseCase(this._repository);

  final WalletRepository _repository;

  Future<Either<Failure, WalletSnapshot>> call({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    throw UnimplementedError(_repository.runtimeType.toString());
  }
}
