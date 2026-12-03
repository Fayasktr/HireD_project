import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/cache/wallet_duty_cache.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:flutter/foundation.dart';

enum WalletStatus { loading, loaded, empty, error }

/// Screen state for the wallet transactions API.
///
/// Home (earnings) always loads **all-time** recent credits into [snapshot].
/// Period filters live on All transactions and only update [ledgerTransactions].
class WalletController extends ChangeNotifier {
  WalletController(this._loadWallet);

  final LoadDriverWalletUseCase _loadWallet;

  WalletStatus _status = WalletStatus.loading;
  WalletSnapshot? _snapshot;
  List<WalletTransaction> _ledgerTransactions = const [];
  String? _errorMessage;
  String? _transactionsErrorMessage;
  String? _ledgerErrorMessage;
  bool _showingCachedOffline = false;
  bool _loadInFlight = false;
  bool _transactionsLoading = false;
  DateTime? _lastNowUtc;
  Duration? _lastUtcOffset;
  /// Period for the All transactions ledger only (not the home recent list).
  WalletPeriod _period = WalletPeriod.allTime;
  DateTime? _customStartLocalDate;
  DateTime? _customEndLocalDate;
  bool _ledgerMatchesRecent = true;

  WalletStatus get status => _status;

  /// Home card + recent list (always all-time / unfiltered).
  WalletSnapshot? get snapshot => _snapshot;

  /// Filtered ledger for [AllTransactionsScreen].
  List<WalletTransaction> get ledgerTransactions =>
      _ledgerMatchesRecent
          ? (_snapshot?.transactions ?? const [])
          : _ledgerTransactions;

  String? get errorMessage => _errorMessage;

  /// Set when a filter reload fails; the earnings card stays visible.
  ///
  /// Network / offline failures use [showingCachedOffline] instead so the
  /// transactions block does not swap to a mid-page Retry.
  String? get transactionsErrorMessage => _transactionsErrorMessage;

  /// Ledger-only error on All transactions (does not clear the home recent list).
  String? get ledgerErrorMessage =>
      _ledgerMatchesRecent ? _transactionsErrorMessage : _ledgerErrorMessage;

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

  /// Seeds a ledger controller from the home recent snapshot (View more).
  void seedFromHome(WalletController home) {
    final homeSnapshot = home.snapshot;
    _snapshot = homeSnapshot;
    _ledgerTransactions = List<WalletTransaction>.unmodifiable(
      homeSnapshot?.transactions ?? const [],
    );
    _ledgerMatchesRecent = true;
    _period = WalletPeriod.allTime;
    _customStartLocalDate = null;
    _customEndLocalDate = null;
    _errorMessage = null;
    _transactionsErrorMessage = home.transactionsErrorMessage;
    _ledgerErrorMessage = null;
    _showingCachedOffline = home.showingCachedOffline;
    _lastNowUtc = home._lastNowUtc;
    _lastUtcOffset = home._lastUtcOffset;
    if (homeSnapshot == null) {
      _status = WalletStatus.loading;
    } else {
      _status = homeSnapshot.transactions.isEmpty
          ? WalletStatus.empty
          : WalletStatus.loaded;
    }
  }

  Future<void> load({
    required DateTime nowUtc,
    required Duration utcOffset,
    WalletPeriod? period,
  }) async {
    if (_loadInFlight || _transactionsLoading) return;

    // Home / full reload always refreshes the unfiltered recent list.
    final loadPeriod = period ?? WalletPeriod.allTime;
    _period = loadPeriod;
    if (loadPeriod != WalletPeriod.custom) {
      _customStartLocalDate = null;
      _customEndLocalDate = null;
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
    _ledgerErrorMessage = null;
    notifyListeners();

    try {
      final result = await _loadWallet(
        nowUtc: nowUtc,
        utcOffset: utcOffset,
        period: loadPeriod,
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
            _ledgerTransactions = const [];
            _ledgerMatchesRecent = true;
            _transactionsErrorMessage = null;
            _showingCachedOffline = false;
          }
        },
        (snapshot) {
          _snapshot = snapshot;
          _ledgerTransactions = List<WalletTransaction>.unmodifiable(
            snapshot.transactions,
          );
          _ledgerMatchesRecent = true;
          _errorMessage = null;
          _showingCachedOffline = false;
          _transactionsErrorMessage = snapshot.transactionsError;
          _ledgerErrorMessage = null;
          _status = snapshot.transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
          if (loadPeriod == WalletPeriod.thisMonth ||
              loadPeriod == WalletPeriod.allTime) {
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
    _ledgerErrorMessage = null;
    _errorMessage = null;
    // Keep the card; do not surface a mid-page Retry for transactions.
    _snapshot = WalletSnapshot(summary: summary, transactions: const []);
    _ledgerTransactions = const [];
    _ledgerMatchesRecent = true;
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
    return _reloadLedger();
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

    return _reloadLedger();
  }

  Future<void> retryTransactions() => _reloadLedger();

  Future<void> retry() {
    return load(
      nowUtc: _lastNowUtc ?? DateTime.now().toUtc(),
      utcOffset: _lastUtcOffset ?? Duration.zero,
    );
  }

  /// Reloads earnings and the all-time recent list without full-page loading.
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
        period: WalletPeriod.allTime,
        customStartLocalDate: null,
        customEndLocalDate: null,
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
          // Home recent list always refreshes; leave an active ledger filter alone.
          if (_ledgerMatchesRecent || _period == WalletPeriod.allTime) {
            _ledgerTransactions = List<WalletTransaction>.unmodifiable(
              snapshot.transactions,
            );
            _ledgerMatchesRecent = true;
            _period = WalletPeriod.allTime;
            _customStartLocalDate = null;
            _customEndLocalDate = null;
          }
          _errorMessage = null;
          _transactionsErrorMessage = null;
          _showingCachedOffline = false;
          _status = snapshot.transactions.isEmpty
              ? WalletStatus.empty
              : WalletStatus.loaded;
          unawaited(WalletDutyCache.saveSummary(snapshot.summary));
        },
      );
    } finally {
      _loadInFlight = false;
      notifyListeners();
    }
  }

  /// Reloads only the All transactions ledger for the selected period.
  Future<void> _reloadLedger() async {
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
    _ledgerErrorMessage = null;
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
            _ledgerErrorMessage = null;
          } else {
            _ledgerErrorMessage = failure.message;
            _showingCachedOffline = false;
          }
        },
        (transactions) {
          _ledgerTransactions =
              List<WalletTransaction>.unmodifiable(transactions);
          _ledgerMatchesRecent = _period == WalletPeriod.allTime;
          _ledgerErrorMessage = null;
          _showingCachedOffline = false;
          // Do not rewrite home [snapshot] recent rows when filtering.
          if (_ledgerMatchesRecent) {
            _snapshot = WalletSnapshot(
              summary: summary,
              transactions: transactions,
            );
            _status = transactions.isEmpty
                ? WalletStatus.empty
                : WalletStatus.loaded;
          }
        },
      );
    } finally {
      _transactionsLoading = false;
      notifyListeners();
    }
  }
}
