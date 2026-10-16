import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:fpdart/fpdart.dart';

/// Wallet read for the signed-in driver. Callers do not pass a driver id.
abstract class WalletRepository {
  Future<Either<Failure, WalletSnapshot>> getWallet({
    required DateTime fromUtc,
    required DateTime toUtc,
  });
}
