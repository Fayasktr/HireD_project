import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:flutter/foundation.dart';

enum WalletStatus { loading, loaded, empty, error }

/// Screen state for the wallet transactions API.
class WalletController extends ChangeNotifier {
  WalletController(this._loadWallet);

  final LoadDriverWalletUseCase _loadWallet;

  WalletStatus _status = WalletStatus.loading;
  WalletSnapshot? _snapshot;
  String? _errorMessage;
  bool _loadInFlight = false;
  DateTime? _lastNowUtc;
  Duration? _lastUtcOffset;

  WalletStatus get status => _status;

  WalletSnapshot? get snapshot => _snapshot;

  String? get errorMessage => _errorMessage;

  /// True only while a successful load is on screen (including an empty month).
  bool get periodSelectionEnabled =>
      _status == WalletStatus.loaded || _status == WalletStatus.empty;

  Future<void> load({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) async {
    if (_loadInFlight) return;

    _lastNowUtc = nowUtc;
    _lastUtcOffset = utcOffset;
    _loadInFlight = true;
    _status = WalletStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet(nowUtc: nowUtc, utcOffset: utcOffset);

      result.fold(
        (failure) {
          _status = WalletStatus.error;
          _errorMessage = failure.message;
          _snapshot = null;
        },
        (snapshot) {
          _snapshot = snapshot;
          _errorMessage = null;
          _status = snapshot.transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
        },
      );
    } finally {
      _loadInFlight = false;
      notifyListeners();
    }
  }

  Future<void> retry() {
    return load(
      nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
      utcOffset: _lastUtcOffset ?? Duration.zero,
    );
  }
}
