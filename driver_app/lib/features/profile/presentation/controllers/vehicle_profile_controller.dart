import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Vehicle details.
class VehicleProfileController extends ChangeNotifier {
  VehicleProfileController(this._getVehicleProfile);

  final GetDriverVehicleProfile _getVehicleProfile;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  DriverVehicleProfile? _profile;
  String? _errorMessage;
  int _requestSerial = 0;

  ProfileLoadPhase get phase => _phase;

  DriverVehicleProfile? get profile => _profile;

  String? get errorMessage => _errorMessage;

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _profile = null;
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final result = await _getVehicleProfile();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      result.fold(
        (failure) {
          _phase = _mapFailure(failure);
          _errorMessage = failure.message;
          _profile = null;
        },
        (profile) {
          _profile = profile;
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
