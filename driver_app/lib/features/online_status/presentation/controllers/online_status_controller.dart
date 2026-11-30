import 'dart:async';

import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/online_status/domain/usecases/get_online_status_usecase.dart';
import 'package:driver_app/features/online_status/domain/usecases/update_online_status_usecase.dart';
import 'package:flutter/foundation.dart';

/// Presentation state for the Trips home Online/Offline switch.
class OnlineStatusController extends ChangeNotifier {
  OnlineStatusController(
    this._getOnlineStatus,
    this._updateOnlineStatus,
  ) {
    _isOnline = _readCachedOnline() ?? false;
  }

  final GetOnlineStatusUseCase _getOnlineStatus;
  final UpdateOnlineStatusUseCase _updateOnlineStatus;

  bool _isOnline = false;
  bool _isLoading = false;
  bool _isUpdating = false;
  String? _errorMessage;

  bool get isOnline => _isOnline;

  bool get isLoading => _isLoading;

  bool get isUpdating => _isUpdating;

  /// Last failure message for the UI to show (then clear if desired).
  String? get errorMessage => _errorMessage;

  bool get canToggle => !_isLoading && !_isUpdating;

  /// Loads the server value. Defaults to offline if the call fails.
  Future<void> load() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    final result = await _getOnlineStatus();
    result.fold(
      (failure) {
        // Keep last cached online flag when offline.
        _errorMessage = failure.message;
      },
      (status) {
        _isOnline = status.isOnline;
        _errorMessage = null;
        _persistOnline(_isOnline);
      },
    );

    _isLoading = false;
    notifyListeners();
  }

  bool? _readCachedOnline() {
    try {
      return DutyCacheStore.instance.readBool(DutyCacheKeys.onlineStatus);
    } catch (_) {
      return null;
    }
  }

  void _persistOnline(bool value) {
    try {
      unawaited(
        DutyCacheStore.instance.writeBool(DutyCacheKeys.onlineStatus, value),
      );
    } catch (_) {}
  }

  /// Applies the toggle. On failure, reverts and sets [errorMessage].
  Future<bool> setOnline(bool value) async {
    if (!canToggle || value == _isOnline) return _isOnline == value;

    final previous = _isOnline;
    _isOnline = value;
    _isUpdating = true;
    _errorMessage = null;
    notifyListeners();

    final result = await _updateOnlineStatus(isOnline: value);
    return result.fold(
      (failure) {
        _isOnline = previous;
        _isUpdating = false;
        _errorMessage = failure.message;
        notifyListeners();
        return false;
      },
      (status) {
        _isOnline = status.isOnline;
        _isUpdating = false;
        _errorMessage = null;
        _persistOnline(_isOnline);
        notifyListeners();
        return true;
      },
    );
  }

  void clearError() {
    if (_errorMessage == null) return;
    _errorMessage = null;
    notifyListeners();
  }
}
