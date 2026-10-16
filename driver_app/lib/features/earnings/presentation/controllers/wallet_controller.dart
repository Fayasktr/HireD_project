import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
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
  WalletPeriod _period = WalletPeriod.thisMonth;

  WalletStatus get status => _status;

  WalletSnapshot? get snapshot => _snapshot;

  String? get errorMessage => _errorMessage;

  WalletPeriod get period => _period;

  String get periodLabel => labelFor(_period);

  String get periodEarningsLabel => earningsLabelFor(_period);

  /// True only while a successful load is on screen (including an empty month).
  bool get periodSelectionEnabled =>
      _status == WalletStatus.loaded || _status == WalletStatus.empty;

  static String labelFor(WalletPeriod period) {
    return switch (period) {
      WalletPeriod.today => EarningsStrings.today,
      WalletPeriod.thisWeek => EarningsStrings.thisWeek,
      WalletPeriod.thisMonth => EarningsStrings.thisMonth,
      WalletPeriod.allTime => EarningsStrings.allTime,
    };
  }

  static String earningsLabelFor(WalletPeriod period) {
    return switch (period) {
      WalletPeriod.today => EarningsStrings.todayEarnings,
      WalletPeriod.thisWeek => EarningsStrings.thisWeekEarnings,
      WalletPeriod.thisMonth => EarningsStrings.thisMonthEarnings,
      WalletPeriod.allTime => EarningsStrings.allTimeEarnings,
    };
  }

  Future<void> load({
    required DateTime nowUtc,
    required Duration utcOffset,
    WalletPeriod? period,
  }) async {
    if (_loadInFlight) return;

    if (period != null) _period = period;
    _lastNowUtc = nowUtc;
    _lastUtcOffset = utcOffset;
    _loadInFlight = true;
    _status = WalletStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet(
        nowUtc: nowUtc,
        utcOffset: utcOffset,
        period: _period,
      );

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

  Future<void> selectPeriod(WalletPeriod period) {
    if (_period == period &&
        (_status == WalletStatus.loaded || _status == WalletStatus.empty)) {
      return Future.value();
    }

    return load(
      nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
      utcOffset: _lastUtcOffset ?? Duration.zero,
      period: period,
    );
  }

  Future<void> retry() {
    return load(
      nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
      utcOffset: _lastUtcOffset ?? Duration.zero,
      period: _period,
    );
  }
}
