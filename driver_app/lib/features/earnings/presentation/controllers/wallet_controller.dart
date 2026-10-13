import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:flutter/foundation.dart';

enum WalletStatus { loading, loaded, empty, error }

/// Screen state for the two wallet reads. Methods throw until Phase 3.
class WalletController extends ChangeNotifier {
  WalletController(this._loadWallet);

  final LoadDriverWalletUseCase _loadWallet;

  WalletStatus get status => throw UnimplementedError();

  WalletSnapshot? get snapshot => throw UnimplementedError();

  String? get errorMessage => throw UnimplementedError();

  /// True only while a successful load is on screen (including an empty month).
  bool get periodSelectionEnabled => throw UnimplementedError();

  Future<void> load({required DateTime nowUtc, required Duration utcOffset}) {
    throw UnimplementedError(_loadWallet.runtimeType.toString());
  }
}
