import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/onboardings/presentation/utils/bank_details_error_message.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/bank_details_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/main_shell_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:flutter/material.dart';

/// Final onboarding step — passbook photo + payout bank account (DPDP).
class BankDetailsScreen extends StatefulWidget {
  const BankDetailsScreen({
    super.key,
    this.controller,
    this.currentStep = 9,
    this.totalSteps = AppDimensions.onboardingTotalSteps,
    this.onSaveSuccess,
  });

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final BankDetailsController? controller;

  final int currentStep;
  final int totalSteps;

  /// When set (widget tests), called instead of navigating to [MainShellScreen].
  final VoidCallback? onSaveSuccess;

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

  double get _progress =>
      widget.currentStep.clamp(1, widget.totalSteps) / widget.totalSteps;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller =
        widget.controller ?? OnboardingInjector.createBankDetailsController();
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
      final message = !_controller.accountsMatch &&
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
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute<void>(
        builder: (_) => const MainShellScreen(),
      ),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: const OnboardingAppBar(
        title: OnboardingStrings.bankAppBarTitle,
      ),
      body: ListenableBuilder(
        listenable: _controller,
        builder: (context, _) {
          return Column(
            children: [
              const SizedBox(height: AppDimensions.space8),
              StepProgressBar(progress: _progress),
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
    );
  }
}
