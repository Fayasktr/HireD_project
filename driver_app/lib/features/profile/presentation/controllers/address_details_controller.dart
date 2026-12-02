import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_address.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_address.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Address (view + edit).
class AddressDetailsController extends ChangeNotifier {
  AddressDetailsController({
    required this._getAddress,
    required this._updateAddress,
    this.canEdit = true,
  });

  final GetDriverAddress _getAddress;
  final UpdateDriverAddress _updateAddress;

  /// When false (e.g. PENDING_REVIEW), hide edit actions.
  final bool canEdit;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  DriverResidentialAddress? _address;
  String? _errorMessage;
  bool _isEditing = false;
  bool _isSaving = false;
  int _requestSerial = 0;

  ProfileLoadPhase get phase => _phase;
  DriverResidentialAddress? get address => _address;
  String? get errorMessage => _errorMessage;
  bool get isEditing => _isEditing;
  bool get isSaving => _isSaving;

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _address = null;
    _isEditing = false;
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final result = await _getAddress();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      result.fold(
        (failure) {
          // Pending drivers may open Profile before saving an address.
          if (failure is NotFoundFailure && canEdit) {
            _address = const DriverResidentialAddress(
              sameAsPermanent: false,
              permanent: ResidentialAddressFields(
                houseName: '',
                addressLine: '',
                district: '',
                state: '',
                pinCode: '',
              ),
              current: ResidentialAddressFields(
                houseName: '',
                addressLine: '',
                district: '',
                state: '',
                pinCode: '',
              ),
            );
            _phase = ProfileLoadPhase.loaded;
            _isEditing = true;
            _errorMessage = null;
            return;
          }
          _phase = _mapFailure(failure);
          _errorMessage = failure.message;
          _address = null;
        },
        (address) {
          _address = address;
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

  void startEditing() {
    if (!canEdit) return;
    _isEditing = true;
    notifyListeners();
  }

  void cancelEditing() {
    _isEditing = false;
    notifyListeners();
  }

  Future<Failure?> save(DriverResidentialAddress address) async {
    if (_isSaving) return null;
    _isSaving = true;
    notifyListeners();

    final result = await _updateAddress(address);
    _isSaving = false;

    return result.fold(
      (failure) {
        notifyListeners();
        return failure;
      },
      (saved) {
        _address = saved;
        _isEditing = false;
        _phase = ProfileLoadPhase.loaded;
        _errorMessage = null;
        notifyListeners();
        return null;
      },
    );
  }

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }
}
