import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/cache/wallet_duty_cache.dart';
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
  String? _transactionsErrorMessage;
  bool _showingCachedOffline = false;
  bool _loadInFlight = false;
  bool _transactionsLoading = false;
  DateTime? _lastNowUtc;
  Duration? _lastUtcOffset;
  WalletPeriod _period = WalletPeriod.thisMonth;
  DateTime? _customStartLocalDate;
  DateTime? _customEndLocalDate;

  WalletStatus get status => _status;

  WalletSnapshot? get snapshot => _snapshot;

  String? get errorMessage => _errorMessage;

  /// Set when a filter reload fails; the earnings card stays visible.
  ///
  /// Network / offline failures use [showingCachedOffline] instead so the
  /// transactions block does not swap to a mid-page Retry.
  String? get transactionsErrorMessage => _transactionsErrorMessage;

  /// True when the wallet card is last-good cache and the network is down.
  bool get showingCachedOffline => _showingCachedOffline;

  bool get isTransactionsLoading => _transactionsLoading;

  WalletPeriod get period => _period;

  /// Inclusive local start day for [WalletPeriod.custom], else null.
  DateTime? get customStartLocalDate => _customStartLocalDate;

  /// Inclusive local end day for [WalletPeriod.custom], else null.
  DateTime? get customEndLocalDate => _customEndLocalDate;

  String get periodLabel {
    final start = _customStartLocalDate;
    final end = _customEndLocalDate;
    if (_period == WalletPeriod.custom && start != null && end != null) {
      return formatCustomRangeLabel(start, end);
    }
    return labelFor(_period);
  }

  /// True only while a successful load is on screen (including an empty month).
  bool get periodSelectionEnabled =>
      (_status == WalletStatus.loaded || _status == WalletStatus.empty) &&
      !_transactionsLoading &&
      !_loadInFlight;

  static String labelFor(WalletPeriod period) {
    return switch (period) {
      WalletPeriod.today => EarningsStrings.today,
      WalletPeriod.thisWeek => EarningsStrings.thisWeek,
      WalletPeriod.thisMonth => EarningsStrings.thisMonth,
      WalletPeriod.allTime => EarningsStrings.allTime,
      WalletPeriod.custom => EarningsStrings.custom,
    };
  }

  /// Short range label for the period pill, e.g. `01 Oct – 13 Oct`.
  static String formatCustomRangeLabel(DateTime start, DateTime end) {
    const months = <String>[
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];

    String dayMonth(DateTime date, {required bool includeYear}) {
      final day = date.day.toString().padLeft(2, '0');
      final month = months[date.month - 1];
      if (!includeYear) return '$day $month';
      return '$day $month ${date.year}';
    }

    final includeYear = start.year != end.year;
    return '${dayMonth(start, includeYear: includeYear)}'
        ' – '
        '${dayMonth(end, includeYear: includeYear)}';
  }

  Future<void> load({
    required DateTime nowUtc,
    required Duration utcOffset,
    WalletPeriod? period,
  }) async {
    if (_loadInFlight || _transactionsLoading) return;

    if (period != null) {
      _period = period;
      if (period != WalletPeriod.custom) {
        _customStartLocalDate = null;
        _customEndLocalDate = null;
      }
    }
    _lastNowUtc = nowUtc;
    _lastUtcOffset = utcOffset;

    if (_snapshot == null) {
      final cached = WalletDutyCache.read();
      if (cached != null) {
        _snapshot = cached;
        _status = WalletStatus.empty;
        _showingCachedOffline = true;
        notifyListeners();
      }
    }

    _loadInFlight = true;
    if (_snapshot == null) {
      _status = WalletStatus.loading;
    }
    _errorMessage = null;
    _transactionsErrorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet(
        nowUtc: nowUtc,
        utcOffset: utcOffset,
        period: _period,
        customStartLocalDate: _customStartLocalDate,
        customEndLocalDate: _customEndLocalDate,
      );

      result.fold(
        (failure) {
          if (_snapshot != null && failure is NetworkFailure) {
            _applyOfflineCachedCard();
          } else {
            _status = WalletStatus.error;
            _errorMessage = failure.message;
            _snapshot = null;
            _transactionsErrorMessage = null;
            _showingCachedOffline = false;
          }
        },
        (snapshot) {
          _snapshot = snapshot;
          _errorMessage = null;
          _showingCachedOffline = false;
          _transactionsErrorMessage = snapshot.transactionsError;
          _status = snapshot.transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
          if (_period == WalletPeriod.thisMonth) {
            unawaited(WalletDutyCache.saveSummary(snapshot.summary));
          }
        },
      );
    } finally {
      _loadInFlight = false;
      notifyListeners();
    }
  }

  void _applyOfflineCachedCard() {
    final summary = _snapshot?.summary;
    if (summary == null) return;
    _showingCachedOffline = true;
    _transactionsErrorMessage = null;
    _errorMessage = null;
    // Keep the card; do not surface a mid-page Retry for transactions.
    _snapshot = WalletSnapshot(summary: summary, transactions: const []);
    _status = WalletStatus.empty;
  }

  Future<void> selectPeriod(WalletPeriod period) {
    if (period == WalletPeriod.custom) {
      // Custom needs a date range; the screen opens the picker first.
      return Future.value();
    }
    if (_period == period &&
        !_transactionsLoading &&
        (_status == WalletStatus.loaded || _status == WalletStatus.empty)) {
      return Future.value();
    }

    _period = period;
    _customStartLocalDate = null;
    _customEndLocalDate = null;
    return _reloadTransactions();
  }

  Future<void> selectCustomRange({
    required DateTime startLocalDate,
    required DateTime endLocalDate,
  }) {
    _period = WalletPeriod.custom;
    _customStartLocalDate = DateTime(
      startLocalDate.year,
      startLocalDate.month,
      startLocalDate.day,
    );
    _customEndLocalDate = DateTime(
      endLocalDate.year,
      endLocalDate.month,
      endLocalDate.day,
    );

    return _reloadTransactions();
  }

  Future<void> retryTransactions() => _reloadTransactions();

  Future<void> retry() {
    return load(
      nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
      utcOffset: _lastUtcOffset ?? Duration.zero,
    );
  }

  /// Reloads earnings and the current period's transactions without replacing
  /// the screen with the full-page loading skeleton.
  Future<void> refresh({
    DateTime? nowUtc,
    Duration? utcOffset,
  }) async {
    final resolvedNow = nowUtc ?? _lastNowUtc ?? DateTime.now().toUtc();
    final resolvedOffset = utcOffset ?? _lastUtcOffset ?? Duration.zero;

    if (_snapshot == null) {
      return load(nowUtc: resolvedNow, utcOffset: resolvedOffset);
    }
    if (_loadInFlight || _transactionsLoading) return;

    _lastNowUtc = resolvedNow;
    _lastUtcOffset = resolvedOffset;
    _loadInFlight = true;
    _transactionsErrorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet(
        nowUtc: resolvedNow,
        utcOffset: resolvedOffset,
        period: _period,
        customStartLocalDate: _customStartLocalDate,
        customEndLocalDate: _customEndLocalDate,
      );

      result.fold(
        (failure) {
          if (failure is NetworkFailure) {
            // Keep the card; soft offline banner instead of mid-page Retry.
            _showingCachedOffline = true;
            _transactionsErrorMessage = null;
          } else {
            _transactionsErrorMessage = failure.message;
            _showingCachedOffline = false;
          }
        },
        (snapshot) {
          _snapshot = snapshot;
          _errorMessage = null;
          _transactionsErrorMessage = null;
          _showingCachedOffline = false;
          _status = snapshot.transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
          if (_period == WalletPeriod.thisMonth) {
            unawaited(WalletDutyCache.saveSummary(snapshot.summary));
          }
        },
      );
    } finally {
      _loadInFlight = false;
      notifyListeners();
    }
  }

  Future<void> _reloadTransactions() async {
    if (_loadInFlight || _transactionsLoading) return;

    final summary = _snapshot?.summary;
    if (summary == null) {
      return load(
        nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
        utcOffset: _lastUtcOffset ?? Duration.zero,
      );
    }

    final nowUtc = _lastNowUtc ?? DateTime.now().toUtc();
    final utcOffset = _lastUtcOffset ?? Duration.zero;
    _lastNowUtc = nowUtc;
    _lastUtcOffset = utcOffset;
    _transactionsLoading = true;
    _transactionsErrorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet.loadTransactions(
        nowUtc: nowUtc,
        utcOffset: utcOffset,
        period: _period,
        customStartLocalDate: _customStartLocalDate,
        customEndLocalDate: _customEndLocalDate,
      );

      result.fold(
        (failure) {
          if (failure is NetworkFailure) {
            _showingCachedOffline = true;
            _transactionsErrorMessage = null;
          } else {
            _transactionsErrorMessage = failure.message;
            _showingCachedOffline = false;
          }
        },
        (transactions) {
          _snapshot = WalletSnapshot(
            summary: summary,
            transactions: transactions,
          );
          _transactionsErrorMessage = null;
          _showingCachedOffline = false;
          _status = transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
        },
      );
    } finally {
      _transactionsLoading = false;
      notifyListeners();
    }
  }
}
