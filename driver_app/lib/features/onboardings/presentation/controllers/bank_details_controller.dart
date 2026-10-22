import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:flutter/foundation.dart';

/// Presentation state for the onboarding bank / passbook step.
class BankDetailsController extends ChangeNotifier {
  BankDetailsController({
    required PickDocumentImageUseCase pickDocumentImage,
    required SaveBankDetailsUseCase saveBankDetails,
  })  : _pickDocumentImage = pickDocumentImage,
        _saveBankDetails = saveBankDetails;

  final PickDocumentImageUseCase _pickDocumentImage;
  final SaveBankDetailsUseCase _saveBankDetails;

  PickedDocumentImage? _passbookImage;
  String _holderName = '';
  String _accountNumber = '';
  String _confirmAccountNumber = '';
  String _ifsc = '';
  bool _isPicking = false;
  bool _isSaving = false;
  bool _disposed = false;

  @override
  void notifyListeners() {
    if (!_disposed) super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  PickedDocumentImage? get passbookImage => _passbookImage;

  bool get isPicking => _isPicking;

  bool get isSaving => _isSaving;

  bool get hasPassbook => _passbookImage != null;

  bool get accountsMatch =>
      _accountNumber.isNotEmpty && _accountNumber == _confirmAccountNumber;

  /// Continue enabled when passbook + all fields are valid and matched.
  bool get canContinue =>
      !_isSaving &&
      !_isPicking &&
      hasPassbook &&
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

  Future<Failure?> pickPassbook(ImagePickSource source) async {
    if (_isPicking || _isSaving) return null;

    _isPicking = true;
    notifyListeners();

    final result = await _pickDocumentImage(source);
    Failure? failure;
    result.fold(
      (error) => failure = error,
      (picked) {
        if (picked != null) _passbookImage = picked;
      },
    );

    _isPicking = false;
    notifyListeners();
    return failure;
  }

  void clearPassbook() {
    if (_isSaving) return;
    _passbookImage = null;
    notifyListeners();
  }

  Future<Failure?> save() async {
    if (!canContinue) {
      if (!accountsMatch &&
          _accountNumber.isNotEmpty &&
          _confirmAccountNumber.isNotEmpty) {
        return const ValidationFailure(
          OnboardingStrings.bankAccountMismatch,
        );
      }
      return const ValidationFailure(
        OnboardingStrings.bankRequiredBeforeContinue,
      );
    }

    final image = _passbookImage;
    if (image == null) {
      return const ValidationFailure(
        OnboardingStrings.bankRequiredBeforeContinue,
      );
    }

    _isSaving = true;
    notifyListeners();

    final result = await _saveBankDetails(
      DriverBankDetails(
        accountHolderName: _holderName.trim(),
        accountNumber: _accountNumber.trim(),
        ifscCode: _ifsc.trim().toUpperCase(),
        passbookImage: image,
      ),
    );

    Failure? failure;
    result.fold((error) => failure = error, (_) {});

    _isSaving = false;
    notifyListeners();
    return failure;
  }

  static bool _isValidIfsc(String raw) {
    final value = raw.trim().toUpperCase();
    return RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$').hasMatch(value);
  }
}
