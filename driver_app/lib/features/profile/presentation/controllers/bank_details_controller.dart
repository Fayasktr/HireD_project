import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Bank details (view + edit account fields).
class BankDetailsController extends ChangeNotifier {
  BankDetailsController({
    required GetDriverBankDetails getBankDetails,
    required UpdateDriverBankDetails updateBankDetails,
    required PickDocumentImageUseCase pickDocumentImage,
  })  : _getBankDetails = getBankDetails,
        _updateBankDetails = updateBankDetails,
        _pickDocumentImage = pickDocumentImage;

  final GetDriverBankDetails _getBankDetails;
  final UpdateDriverBankDetails _updateBankDetails;
  final PickDocumentImageUseCase _pickDocumentImage;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  DriverBankDetails? _details;
  String? _errorMessage;
  int _requestSerial = 0;

  String _holderName = '';
  String _accountNumber = '';
  String _confirmAccountNumber = '';
  String _ifsc = '';
  bool _isSaving = false;
  bool _isPickingPassbook = false;
  PickedDocumentImage? _pendingPassbook;

  ProfileLoadPhase get phase => _phase;

  DriverBankDetails? get details => _details;

  String? get errorMessage => _errorMessage;

  String get holderName => _holderName;

  String get accountNumber => _accountNumber;

  String get confirmAccountNumber => _confirmAccountNumber;

  String get ifsc => _ifsc;

  bool get isSaving => _isSaving;

  bool get isPickingPassbook => _isPickingPassbook;

  PickedDocumentImage? get pendingPassbook => _pendingPassbook;

  bool get accountsMatch =>
      _accountNumber.isNotEmpty && _accountNumber == _confirmAccountNumber;

  bool get canSaveAccount =>
      !_isSaving &&
      _holderName.trim().isNotEmpty &&
      _accountNumber.trim().length >= 9 &&
      accountsMatch &&
      _isValidIfsc(_ifsc);

  void updateHolderName(String value) {
    _holderName = value;
    notifyListeners();
  }

  void updateAccountNumber(String value) {
    _accountNumber = value;
    notifyListeners();
  }

  void updateConfirmAccountNumber(String value) {
    _confirmAccountNumber = value;
    notifyListeners();
  }

  void updateIfsc(String value) {
    _ifsc = value;
    notifyListeners();
  }

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _details = null;
    _pendingPassbook = null;
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final result = await _getBankDetails();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      result.fold(
        (failure) {
          _phase = _mapFailure(failure);
          _errorMessage = failure.message;
          _details = null;
        },
        (details) {
          _details = details;
          _seedForm(details);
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

  Future<Failure?> saveAccount() async {
    if (!canSaveAccount) {
      if (!accountsMatch &&
          _accountNumber.isNotEmpty &&
          _confirmAccountNumber.isNotEmpty) {
        return const ValidationFailure(ProfileStrings.bankAccountMismatch);
      }
      return const ValidationFailure(ProfileStrings.bankRequiredBeforeSave);
    }

    _isSaving = true;
    notifyListeners();

    final result = await _updateBankDetails(
      BankAccountUpdate(
        accountHolderName: _holderName,
        accountNumber: _accountNumber,
        ifscCode: _ifsc,
      ),
    );

    Failure? failure;
    result.fold(
      (error) => failure = error,
      (details) {
        _details = details;
        _seedForm(details);
        _accountNumber = '';
        _confirmAccountNumber = '';
      },
    );

    _isSaving = false;
    notifyListeners();
    return failure;
  }

  Future<Failure?> pickPassbook(ImagePickSource source) async {
    if (_isPickingPassbook || _isSaving) return null;

    _isPickingPassbook = true;
    notifyListeners();

    final result = await _pickDocumentImage(source);
    Failure? failure;
    result.fold(
      (error) => failure = error,
      (picked) {
        if (picked != null) _pendingPassbook = picked;
      },
    );

    _isPickingPassbook = false;
    notifyListeners();
    return failure;
  }

  void clearPendingPassbook() {
    _pendingPassbook = null;
    notifyListeners();
  }

  /// Passbook upload API is not wired yet — UI can pick/preview only.
  Failure? savePassbookUnavailable() {
    return const ValidationFailure(ProfileStrings.bankPassbookUpdateSoon);
  }

  void _seedForm(DriverBankDetails details) {
    _holderName = details.accountHolderName;
    _ifsc = details.ifscCode;
    // Full account number is never returned — driver must re-enter to update.
    _accountNumber = '';
    _confirmAccountNumber = '';
  }

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }

  static bool _isValidIfsc(String raw) {
    final value = raw.trim().toUpperCase();
    return RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$').hasMatch(value);
  }
}
