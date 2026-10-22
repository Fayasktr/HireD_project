import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Personal info.
class PersonalInfoController extends ChangeNotifier {
  PersonalInfoController(this._getPersonalInfo);

  final GetDriverPersonalInfo _getPersonalInfo;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  DriverPersonalInfo? _info;
  String? _errorMessage;
  int _requestSerial = 0;

  ProfileLoadPhase get phase => _phase;

  DriverPersonalInfo? get info => _info;

  String? get errorMessage => _errorMessage;

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _info = null;
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final result = await _getPersonalInfo();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      result.fold(
        (failure) {
          _phase = _mapFailure(failure);
          _errorMessage = failure.message;
          _info = null;
        },
        (info) {
          _info = info;
          _phase = ProfileLoadPhase.loaded;
          _errorMessage = null;
        },
      );
      notifyListeners();
      if (!done.isCompleted) done.complete();
    });
    return done.future;
  }

  Future<void> retry() => load();

  Future<void> refresh() => load();

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }
}
