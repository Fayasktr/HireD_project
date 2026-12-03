import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/usecases/get_residential_address_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_residential_address_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/onboarding_session_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_details_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_fields_section.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Collects permanent + current residential address via onboarding API.
///
/// Placed after profile photo and before vehicle + interested regions.
class AddressDetailsScreen extends StatefulWidget {
  const AddressDetailsScreen({
    super.key,
    this.currentStep = OnboardingSteps.address,
    this.totalSteps = OnboardingSteps.total,
    this.saveAddress,
    this.getAddress,
    this.onContinue,
    this.session,
  });

  final int currentStep;
  final int totalSteps;

  /// Shared onboarding state; production uses [OnboardingInjector].
  final OnboardingSessionController? session;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final SaveResidentialAddressUseCase? saveAddress;

  /// Prefills fields from `GET .../profile/address` when available.
  final GetResidentialAddressUseCase? getAddress;

  /// When set (widget tests), called instead of navigating to vehicle details.
  final VoidCallback? onContinue;

  @override
  State<AddressDetailsScreen> createState() => _AddressDetailsScreenState();
}

class _AddressDetailsScreenState extends State<AddressDetailsScreen> {
  late final SaveResidentialAddressUseCase _saveAddress;
  late final GetResidentialAddressUseCase _getAddress;
  late final OnboardingSessionController _session;
  final _permanent = AddressFieldControllers();
  final _current = AddressFieldControllers();
  bool _sameAsPermanent = false;
  bool _isSaving = false;
  bool _isLoading = true;

  bool get _canContinue {
    if (_isSaving) return false;
    if (!_permanent.isComplete) return false;
    if (_sameAsPermanent) return true;
    return _current.isComplete;
  }

  @override
  void initState() {
    super.initState();
    _saveAddress =
        widget.saveAddress ??
        OnboardingInjector.createSaveResidentialAddressUseCase();
    _getAddress =
        widget.getAddress ??
        OnboardingInjector.createGetResidentialAddressUseCase();
    _session = widget.session ?? OnboardingInjector.createSession();
    _prefillSavedAddress();
  }

  Future<void> _prefillSavedAddress() async {
    // Widget-only tests that skip network also skip prefill.
    if (widget.onContinue != null && widget.saveAddress == null) {
      if (mounted) setState(() => _isLoading = false);
      return;
    }

    try {
      final result = await _getAddress();
      if (!mounted) return;
      result.fold(
        (_) {
          // 404 / errors → empty form; driver can enter address fresh.
        },
        (address) {
          // Already on the server — Continue with no edits must not re-save.
          _session.markAddressSaved(address);
          void apply(AddressFieldControllers c, ResidentialAddressFields f) {
            c.houseName.text = f.houseName;
            c.addressLine.text = f.addressLine;
            c.district.text = f.district;
            c.state.text = f.state;
            c.pinCode.text = f.pinCode;
          }

          apply(_permanent, address.permanent);
          apply(_current, address.current);
          _sameAsPermanent = address.sameAsPermanent;
        },
      );
    } catch (_) {
      // fall back to empty form if prefill throws
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  void dispose() {
    _permanent.dispose();
    _current.dispose();
    super.dispose();
  }

  void _onFieldsChanged() {
    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }
    // CTA rebuilds via ListenableBuilder on field controllers.
    setState(() {});
  }

  void _onSameAsPermanentChanged(bool value) {
    setState(() {
      _sameAsPermanent = value;
      if (value) {
        _current.copyFrom(_permanent);
      }
    });
  }

  ResidentialAddressFields _fieldsFrom(AddressFieldControllers c) {
    return ResidentialAddressFields(
      houseName: c.houseName.text,
      addressLine: c.addressLine.text,
      district: c.district.text,
      state: c.state.text,
      pinCode: c.pinCode.text,
    );
  }

  Future<void> _onContinue() async {
    if (_permanent.hasInvalidPin ||
        (!_sameAsPermanent && _current.hasInvalidPin)) {
      AppSnackBar.error(context, OnboardingStrings.addressInvalidPin);
      return;
    }

    if (!_canContinue) {
      AppSnackBar.error(
        context,
        OnboardingStrings.addressRequiredBeforeContinue,
      );
      return;
    }

    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }

    final onContinue = widget.onContinue;
    // Widget-only tests pass [onContinue] without [saveAddress] to skip network.
    if (onContinue != null && widget.saveAddress == null) {
      onContinue();
      return;
    }

    final address = DriverResidentialAddress(
      sameAsPermanent: _sameAsPermanent,
      permanent: _fieldsFrom(_permanent),
      current: _fieldsFrom(_current),
    );

    void goNext() {
      if (onContinue != null) {
        onContinue();
        return;
      }
      Navigator.pushReplacement(
        context,
        MaterialPageRoute<void>(
          builder: (_) => const VehicleDetailsScreen(
            currentStep: OnboardingSteps.vehicleAndLocation,
            skipProfilePictureGate: true,
          ),
        ),
      );
    }

    // Nothing changed since the last save — just move on, no re-upload.
    if (_session.isAddressUnchanged(address)) {
      goNext();
      return;
    }

    setState(() => _isSaving = true);
    final result = await _saveAddress(address);
    if (!mounted) return;
    setState(() => _isSaving = false);

    await result.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (_) async {
        _session.markAddressSaved(address);
        goNext();
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: OnboardingStepAppBar(
        currentStep: widget.currentStep,
        totalSteps: widget.totalSteps,
      ),
      body: Column(
        children: [
          OnboardingStepProgress(
            currentStep: widget.currentStep,
            totalSteps: widget.totalSteps,
          ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : AddressDetailsBody(
                    permanent: _permanent,
                    current: _current,
                    sameAsPermanent: _sameAsPermanent,
                    onSameAsPermanentChanged: _onSameAsPermanentChanged,
                    onChanged: _onFieldsChanged,
                  ),
          ),
          ListenableBuilder(
            listenable: Listenable.merge([
              ..._permanent.listenable,
              ..._current.listenable,
            ]),
            builder: (context, _) => PrimaryBottomBar(
              label: OnboardingStrings.continueLabel,
              enabled: !_isLoading && _canContinue,
              isLoading: _isSaving,
              onPressed: _onContinue,
            ),
          ),
        ],
      ),
    );
  }
}
