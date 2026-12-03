import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/onboardings/presentation/utils/bank_details_error_message.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/bank_details_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/main_shell_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Final onboarding step — passbook photo + payout bank account (DPDP).
///
/// Bank details are optional: the driver can skip and add them later
/// from Profile. Static chrome is not rebuilt on controller ticks.
class BankDetailsScreen extends StatefulWidget {
  const BankDetailsScreen({
    super.key,
    this.controller,
    this.currentStep = OnboardingSteps.bank,
    this.totalSteps = OnboardingSteps.total,
    this.onSaveSuccess,
    this.onSkip,
    this.allowBack = true,
  });

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final BankDetailsController? controller;

  /// False when reached as the final onboarding step: no back button
  /// and system back is blocked. Profile's bank screen keeps back.
  final bool allowBack;

  final int currentStep;
  final int totalSteps;

  /// When set (widget tests), called instead of navigating to [MainShellScreen].
  final VoidCallback? onSaveSuccess;

  /// When set (widget tests), called instead of persisting skip + navigating.
  final VoidCallback? onSkip;

  @override
  State<BankDetailsScreen> createState() => _BankDetailsScreenState();
}

class _BankDetailsScreenState extends State<BankDetailsScreen> {
  late final BankDetailsController _controller;
  late final bool _ownsController;

  final _holderNameController = TextEditingController();
  final _accountNumberController = TextEditingController();
  final _confirmAccountNumberController = TextEditingController();
  final _ifscController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller =
        widget.controller ?? OnboardingInjector.createBankDetailsController();
    // Restore entries kept in the shared onboarding session.
    _holderNameController.text = _controller.holderName;
    _accountNumberController.text = _controller.accountNumber;
    _confirmAccountNumberController.text = _controller.confirmAccountNumber;
    _ifscController.text = _controller.ifsc;
  }

  @override
  void dispose() {
    _holderNameController.dispose();
    _accountNumberController.dispose();
    _confirmAccountNumberController.dispose();
    _ifscController.dispose();
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  void _syncFields() {
    _controller
      ..updateHolderName(_holderNameController.text)
      ..updateAccountNumber(_accountNumberController.text)
      ..updateConfirmAccountNumber(_confirmAccountNumberController.text)
      ..updateIfsc(_ifscController.text);
  }

  Future<void> _onPassbookTap() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final failure = await _controller.pickPassbook(source);
    if (failure != null && mounted) {
      AppSnackBar.error(context, bankDetailsErrorMessage(failure));
    }
  }

  Future<void> _onContinue() async {
    _syncFields();

    if (!_controller.canContinue) {
      final message =
          !_controller.accountsMatch &&
              _accountNumberController.text.isNotEmpty &&
              _confirmAccountNumberController.text.isNotEmpty
          ? OnboardingStrings.bankAccountMismatch
          : OnboardingStrings.bankRequiredBeforeContinue;
      AppSnackBar.error(context, message);
      return;
    }

    final failure = await _controller.save();
    if (!mounted) return;

    if (failure != null) {
      AppSnackBar.error(context, bankDetailsErrorMessage(failure));
      return;
    }

    AppSnackBar.success(context, OnboardingStrings.bankSaveSuccessMessage);
    final onSuccess = widget.onSaveSuccess;
    if (onSuccess != null) {
      onSuccess();
      return;
    }
    _goHome();
  }

  Future<void> _onSkip() async {
    final onSkip = widget.onSkip;
    if (onSkip != null) {
      onSkip();
      return;
    }
    await OnboardingInjector.createLocalDataSource().setBankDetailsSkipped(
      value: true,
    );
    if (!mounted) return;
    _goHome();
  }

  void _goHome() {
    // Onboarding is complete — drop the shared session state.
    OnboardingInjector.resetSession();
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute<void>(builder: (_) => const MainShellScreen()),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: widget.allowBack,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: OnboardingAppBar(
          title: OnboardingStrings.bankAppBarTitle,
          currentStep: widget.currentStep,
          totalSteps: widget.totalSteps,
          showBackButton: widget.allowBack,
        ),
        body: Column(
          children: [
            OnboardingStepProgress(
              currentStep: widget.currentStep,
              totalSteps: widget.totalSteps,
            ),
            Expanded(
              child: ListenableBuilder(
                listenable: _controller,
                builder: (context, _) {
                  return Column(
                    children: [
                      Expanded(
                        child: BankDetailsBody(
                          passbookImage: _controller.passbookImage,
                          isPickingPassbook: _controller.isPicking,
                          onPassbookTap: _onPassbookTap,
                          onRemovePassbook: _controller.clearPassbook,
                          holderNameController: _holderNameController,
                          accountNumberController: _accountNumberController,
                          confirmAccountNumberController:
                              _confirmAccountNumberController,
                          ifscController: _ifscController,
                          onChanged: _syncFields,
                        ),
                      ),
                      // Outlined secondary button so Skip stands apart
                      // from the page background (step is optional).
                      Padding(
                        padding: const EdgeInsets.fromLTRB(
                          AppDimensions.space16,
                          AppDimensions.space8,
                          AppDimensions.space16,
                          AppDimensions.space8,
                        ),
                        child: AppButton(
                          label: OnboardingStrings.bankSkipLabel,
                          variant: AppButtonVariant.secondary,
                          onPressed: _controller.isSaving ? null : _onSkip,
                        ),
                      ),
                      PrimaryBottomBar(
                        label: OnboardingStrings.bankContinueLabel,
                        enabled: _controller.canContinue,
                        isLoading: _controller.isSaving,
                        onPressed: _onContinue,
                      ),
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
