import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_passbook.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Bank details (read-only + rejected-field edit).
class BankDetailsController extends ChangeNotifier {
  BankDetailsController(
    this._getBankDetails,
    this._updateBankDetails,
    this._pickDocumentImage, {
    UploadDriverPassbook? uploadPassbook,
  }) : _uploadPassbook = uploadPassbook; // ignore: prefer_initializing_formals - private field, public named param

  final GetDriverBankDetails _getBankDetails;
  final UpdateDriverBankDetails _updateBankDetails;
  final PickDocumentImageUseCase _pickDocumentImage;
  final UploadDriverPassbook? _uploadPassbook;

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
  bool _isEditing = false;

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

  bool get isEditing => _isEditing;

  /// True when no bank account exists yet and the add form is open.
  bool get isAdding => _isEditing && _details == null;

  /// Only offer update CTA when bank details or passbook document is rejected.
  bool get showUpdateCta {
    final details = _details;
    if (details == null || _isEditing) return false;
    return details.canUpdate;
  }

  bool get accountsMatch =>
      _accountNumber.isNotEmpty && _accountNumber == _confirmAccountNumber;

  /// When rejected, only flagged fields are editable; otherwise all fields.
  bool isFieldEditable(BankRejectedField field) {
    if (!_isEditing) return false;
    final details = _details;
    if (details == null) return true; // add mode: every field is new
    if (details.rejectedFields.isEmpty) return true;
    return details.isFieldRejected(field);
  }

  bool get canSaveAccount {
    if (_isSaving || !_isEditing) return false;
    final details = _details;
    if (details == null) {
      // Add mode requires every field plus a passbook photo.
      return _holderName.trim().isNotEmpty &&
          _accountNumber.trim().length >= 9 &&
          accountsMatch &&
          _isValidIfsc(_ifsc) &&
          _pendingPassbook != null;
    }

    final holderEditable =
        isFieldEditable(BankRejectedField.accountHolderName);
    final accountEditable =
        isFieldEditable(BankRejectedField.accountNumber);
    final ifscEditable = isFieldEditable(BankRejectedField.ifscCode);
    final passbookEditable = isFieldEditable(BankRejectedField.passbook);

    final hasAccountEdits =
        holderEditable || accountEditable || ifscEditable;
    if (!hasAccountEdits && !passbookEditable) return false;

    if (holderEditable && _holderName.trim().isEmpty) return false;
    if (accountEditable &&
        (_accountNumber.trim().length < 9 || !accountsMatch)) {
      return false;
    }
    if (ifscEditable && !_isValidIfsc(_ifsc)) return false;

    // Passbook-only: enable when a replacement photo is pending.
    if (!hasAccountEdits && passbookEditable) {
      return _pendingPassbook != null;
    }

    return hasAccountEdits;
  }

  void enterEditMode() {
    if (_details == null || _isEditing || !_details!.canUpdate) return;
    _isEditing = true;
    _seedForm(_details!);
    notifyListeners();
  }

  void exitEditMode() {
    if (!_isEditing) return;
    _isEditing = false;
    _pendingPassbook = null;
    final details = _details;
    if (details != null) _seedForm(details);
    notifyListeners();
  }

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
    _isEditing = false;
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
          // No bank account saved yet — open the add form instead of a dead end.
          if (failure is NotFoundFailure) {
            _details = null;
            _isEditing = true;
            _phase = ProfileLoadPhase.loaded;
            _errorMessage = null;
            return;
          }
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
      if (isFieldEditable(BankRejectedField.accountNumber) &&
          !accountsMatch &&
          _accountNumber.isNotEmpty &&
          _confirmAccountNumber.isNotEmpty) {
        return const ValidationFailure(ProfileStrings.bankAccountMismatch);
      }
      return const ValidationFailure(ProfileStrings.bankRequiredBeforeSave);
    }

    if (isAdding) return _saveNewAccount();

    final holderEditable =
        isFieldEditable(BankRejectedField.accountHolderName);
    final accountEditable =
        isFieldEditable(BankRejectedField.accountNumber);
    final ifscEditable = isFieldEditable(BankRejectedField.ifscCode);
    final hasAccountEdits =
        holderEditable || accountEditable || ifscEditable;

    if (!hasAccountEdits) {
      return savePassbookUnavailable();
    }

    _isSaving = true;
    notifyListeners();

    final result = await _updateBankDetails(
      BankAccountUpdate(
        accountHolderName: holderEditable ? _holderName : null,
        accountNumber: accountEditable ? _accountNumber : null,
        ifscCode: ifscEditable ? _ifsc : null,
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
        _isEditing = false;
        _pendingPassbook = null;
      },
    );

    _isSaving = false;
    notifyListeners();
    return failure;
  }

  /// Add mode: upload passbook first, then create the account.
  Future<Failure?> _saveNewAccount() async {
    final uploadPassbook = _uploadPassbook;
    final pending = _pendingPassbook;
    if (uploadPassbook == null || pending == null) {
      return const ValidationFailure(ProfileStrings.bankPassbookUpdateSoon);
    }

    _isSaving = true;
    notifyListeners();

    Failure? failure;
    final uploadResult = await uploadPassbook(pending);
    uploadResult.fold((error) => failure = error, (_) {});

    if (failure == null) {
      final result = await _updateBankDetails(
        BankAccountUpdate(
          accountHolderName: _holderName.trim(),
          accountNumber: _accountNumber.trim(),
          ifscCode: _ifsc.trim().toUpperCase(),
        ),
      );
      result.fold(
        (error) => failure = error,
        (details) {
          _details = details;
          _seedForm(details);
          _accountNumber = '';
          _confirmAccountNumber = '';
          _isEditing = false;
          _pendingPassbook = null;
        },
      );
    }

    _isSaving = false;
    notifyListeners();
    return failure;
  }

  Future<Failure?> pickPassbook(ImagePickSource source) async {
    if (!isFieldEditable(BankRejectedField.passbook)) return null;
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
