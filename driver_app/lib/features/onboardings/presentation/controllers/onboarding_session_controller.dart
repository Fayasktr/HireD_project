import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:flutter/foundation.dart';

/// One shared state for the whole onboarding flow (steps 2–10).
///
/// Screens come and go (back navigation, pushReplacement), so per-screen
/// state is lost; this session keeps the driver's entries and a fingerprint
/// of what was already saved to the server. On Continue, a step whose data
/// matches the saved fingerprint skips the upload and just navigates on.
class OnboardingSessionController extends ChangeNotifier {
  // Profile picture (step 2).
  PickedDocumentImage? profileImage;
  String? _uploadedProfileImagePath;

  // Address (step 3) — last address known to be on the server.
  DriverResidentialAddress? savedAddress;

  // Vehicle + operating location (step 4).
  DriverVehicleCapabilities? savedCapabilities;
  OperatingLocation? savedLocation;

  // Bank (step 10) — entries plus fingerprint of the last successful save.
  PickedDocumentImage? bankPassbookImage;
  String bankHolderName = '';
  String bankAccountNumber = '';
  String bankIfsc = '';
  String? _savedBankFingerprint;

  // ---- profile picture ---------------------------------------------------

  bool isProfileImageUploaded(PickedDocumentImage? image) =>
      image != null && _uploadedProfileImagePath == image.path;

  void setProfileImage(PickedDocumentImage? image) {
    profileImage = image;
    notifyListeners();
  }

  void markProfileImageUploaded(PickedDocumentImage image) {
    profileImage = image;
    _uploadedProfileImagePath = image.path;
    notifyListeners();
  }

  // ---- address -------------------------------------------------------------

  bool isAddressUnchanged(DriverResidentialAddress address) {
    final saved = savedAddress;
    return saved != null && _addressEquals(saved, address);
  }

  void markAddressSaved(DriverResidentialAddress address) {
    savedAddress = address;
    notifyListeners();
  }

  // ---- vehicle + location --------------------------------------------------

  bool isCapabilitiesUnchanged(DriverVehicleCapabilities capabilities) {
    final saved = savedCapabilities;
    return saved != null &&
        _setEquals(
          saved.vehicleTypeApiValues,
          capabilities.vehicleTypeApiValues,
        ) &&
        _setEquals(saved.fuelTypeApiValues, capabilities.fuelTypeApiValues) &&
        _setEquals(saved.gearTypeApiValues, capabilities.gearTypeApiValues);
  }

  bool isLocationUnchanged(OperatingLocation location) {
    final saved = savedLocation;
    return saved != null &&
        saved.zone == location.zone &&
        _setEquals(saved.regionIds, location.regionIds);
  }

  void markVehicleSaved({
    required DriverVehicleCapabilities capabilities,
    required OperatingLocation location,
  }) {
    savedCapabilities = capabilities;
    savedLocation = location;
    notifyListeners();
  }

  void markLocationSaved(OperatingLocation location) {
    savedLocation = location;
    notifyListeners();
  }

  void markCapabilitiesSaved(DriverVehicleCapabilities capabilities) {
    savedCapabilities = capabilities;
    notifyListeners();
  }

  // ---- bank ------------------------------------------------------------------

  String _bankFingerprint({
    required String holderName,
    required String accountNumber,
    required String ifsc,
    required String? passbookPath,
  }) =>
      '${holderName.trim()}|${accountNumber.trim()}|'
      '${ifsc.trim().toUpperCase()}|${passbookPath ?? ''}';

  bool isBankUnchanged({
    required String holderName,
    required String accountNumber,
    required String ifsc,
    required String? passbookPath,
  }) =>
      _savedBankFingerprint != null &&
      _savedBankFingerprint ==
          _bankFingerprint(
            holderName: holderName,
            accountNumber: accountNumber,
            ifsc: ifsc,
            passbookPath: passbookPath,
          );

  void markBankSaved({
    required String holderName,
    required String accountNumber,
    required String ifsc,
    required String? passbookPath,
  }) {
    _savedBankFingerprint = _bankFingerprint(
      holderName: holderName,
      accountNumber: accountNumber,
      ifsc: ifsc,
      passbookPath: passbookPath,
    );
    notifyListeners();
  }

  /// Clears everything — onboarding finished or was cancelled.
  void reset() {
    profileImage = null;
    _uploadedProfileImagePath = null;
    savedAddress = null;
    savedCapabilities = null;
    savedLocation = null;
    bankPassbookImage = null;
    bankHolderName = '';
    bankAccountNumber = '';
    bankIfsc = '';
    _savedBankFingerprint = null;
    notifyListeners();
  }

  static bool _setEquals<T>(Iterable<T> a, Iterable<T> b) {
    final setA = a.toSet();
    final setB = b.toSet();
    return setA.length == setB.length && setA.containsAll(setB);
  }

  static bool _fieldsEqual(
    ResidentialAddressFields a,
    ResidentialAddressFields b,
  ) =>
      a.houseName.trim() == b.houseName.trim() &&
      a.addressLine.trim() == b.addressLine.trim() &&
      a.district.trim() == b.district.trim() &&
      a.state.trim() == b.state.trim() &&
      a.pinCode.trim() == b.pinCode.trim();

  static bool _addressEquals(
    DriverResidentialAddress a,
    DriverResidentialAddress b,
  ) =>
      a.sameAsPermanent == b.sameAsPermanent &&
      _fieldsEqual(a.permanent, b.permanent) &&
      _fieldsEqual(a.current, b.current);
}
