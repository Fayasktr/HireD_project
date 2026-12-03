import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/widgets/bank_details_readonly_section.dart';
import 'package:driver_app/features/profile/presentation/widgets/bank_passbook_section.dart';
import 'package:driver_app/features/profile/presentation/widgets/bank_payout_form_section.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Profile → Bank details (read-only view; edit via Update CTA).
class BankDetailsScreen extends StatefulWidget {
  const BankDetailsScreen({
    super.key,
    required this.controller,
  });

  final BankDetailsController controller;

  @override
  State<BankDetailsScreen> createState() => _BankDetailsScreenState();
}

class _BankDetailsScreenState extends State<BankDetailsScreen> {
  final _holderNameController = TextEditingController();
  final _accountNumberController = TextEditingController();
  final _confirmAccountNumberController = TextEditingController();
  final _ifscController = TextEditingController();
  bool _formSeeded = false;

  @override
  void initState() {
    super.initState();
    widget.controller
      ..addListener(_onControllerChanged)
      ..load();
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerChanged);
    _holderNameController.dispose();
    _accountNumberController.dispose();
    _confirmAccountNumberController.dispose();
    _ifscController.dispose();
    super.dispose();
  }

  void _onControllerChanged() {
    final details = widget.controller.details;
    if (details != null &&
        widget.controller.phase == ProfileLoadPhase.loaded &&
        !_formSeeded) {
      _holderNameController.text = details.accountHolderName;
      _ifscController.text = details.ifscCode;
      _accountNumberController.clear();
      _confirmAccountNumberController.clear();
      _formSeeded = true;
    }
    if (widget.controller.phase == ProfileLoadPhase.loading) {
      _formSeeded = false;
    }
    // Re-seed form when entering edit mode after a successful save/exit.
    if (details != null &&
        widget.controller.isEditing &&
        _accountNumberController.text.isEmpty &&
        _holderNameController.text != details.accountHolderName) {
      _holderNameController.text = details.accountHolderName;
      _ifscController.text = details.ifscCode;
    }
    // Scaffold rebuilds via ListenableBuilder.
  }

  void _syncFields() {
    widget.controller
      ..updateHolderName(_holderNameController.text)
      ..updateAccountNumber(_accountNumberController.text)
      ..updateConfirmAccountNumber(_confirmAccountNumberController.text)
      ..updateIfsc(_ifscController.text);
  }

  Future<void> _onChangePassbook() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final failure = await widget.controller.pickPassbook(source);
    if (failure != null && mounted) {
      AppSnackBar.error(context, failure.message);
    }
  }

  Future<void> _onSaveAccount() async {
    _syncFields();
    final failure = await widget.controller.saveAccount();
    if (!mounted) return;

    if (failure != null) {
      AppSnackBar.error(context, failure.message);
      return;
    }

    _accountNumberController.clear();
    _confirmAccountNumberController.clear();
    final details = widget.controller.details;
    if (details != null) {
      _holderNameController.text = details.accountHolderName;
      _ifscController.text = details.ifscCode;
    }
    AppSnackBar.success(context, ProfileStrings.bankSaveSuccess);
  }

  void _onSavePassbook() {
    // Add mode uploads the passbook together with the account save.
    if (widget.controller.isAdding) {
      _onSaveAccount();
      return;
    }
    final failure = widget.controller.savePassbookUnavailable();
    if (failure != null) {
      AppSnackBar.info(context, failure.message);
    }
  }

  bool _handleBack() {
    if (widget.controller.isAdding) return true;
    if (widget.controller.isEditing) {
      widget.controller.exitEditMode();
      _accountNumberController.clear();
      _confirmAccountNumberController.clear();
      final details = widget.controller.details;
      if (details != null) {
        _holderNameController.text = details.accountHolderName;
        _ifscController.text = details.ifscCode;
      }
      return false;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final controller = widget.controller;

        return PopScope(
          // Add mode (no account yet) must be leavable without saving;
          // only editing an existing account intercepts back.
          canPop: !controller.isEditing || controller.isAdding,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop) _handleBack();
          },
          child: Scaffold(
            backgroundColor: AppColors.scaffoldBackground,
            appBar: AppBar(
              title: Text(
                ProfileStrings.bankDetailsTitle,
                style: AppTextStyles.titleMedium(color: AppColors.onSurface),
              ),
              backgroundColor: AppColors.scaffoldBackground,
              leading: IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () {
                  if (_handleBack()) Navigator.of(context).maybePop();
                },
              ),
            ),
            body: switch (controller.phase) {
              ProfileLoadPhase.initial ||
              ProfileLoadPhase.loading =>
                const ProfileLoadingView(),
              ProfileLoadPhase.noInternet => ProfileErrorView(
                  title: ProfileStrings.errorNoInternetTitle,
                  body: ProfileStrings.errorNoInternetBody,
                  onRetry: controller.retry,
                ),
              ProfileLoadPhase.error => ProfileErrorView(
                  title: ProfileStrings.errorTitle,
                  body: controller.errorMessage ?? ProfileStrings.errorBody,
                  onRetry: controller.retry,
                ),
              ProfileLoadPhase.unauthorized => const ProfileErrorView(
                  title: ProfileStrings.unauthorizedTitle,
                  body: ProfileStrings.unauthorizedBody,
                ),
              ProfileLoadPhase.notFound => const ProfileErrorView(
                  title: ProfileStrings.bankNotFoundTitle,
                  body: ProfileStrings.bankNotFoundBody,
                ),
              ProfileLoadPhase.loaded => controller.isEditing
                  ? _LoadedBankDetailsEditor(
                      controller: controller,
                      holderNameController: _holderNameController,
                      accountNumberController: _accountNumberController,
                      confirmAccountNumberController:
                          _confirmAccountNumberController,
                      ifscController: _ifscController,
                      onChanged: _syncFields,
                      onChangePassbook: _onChangePassbook,
                      onSaveAccount: _onSaveAccount,
                      onSavePassbook: _onSavePassbook,
                    )
                  : _LoadedBankDetailsView(controller: controller),
            },
          ),
        );
      },
    );
  }
}

class _LoadedBankDetailsView extends StatelessWidget {
  const _LoadedBankDetailsView({required this.controller});

  final BankDetailsController controller;

  @override
  Widget build(BuildContext context) {
    final details = controller.details;
    if (details == null) {
      return ProfileErrorView(
        title: ProfileStrings.errorTitle,
        body: ProfileStrings.errorBody,
        onRetry: controller.retry,
      );
    }

    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: controller.refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space8,
                AppDimensions.screenPaddingH,
                AppDimensions.screenPaddingBottom,
              ),
              children: [
                BankDetailsReadonlySection(details: details),
              ],
            ),
          ),
        ),
        if (controller.showUpdateCta)
          PrimaryBottomBar(
            label: ProfileStrings.bankUpdateCta,
            onPressed: controller.enterEditMode,
          ),
      ],
    );
  }
}

class _LoadedBankDetailsEditor extends StatelessWidget {
  const _LoadedBankDetailsEditor({
    required this.controller,
    required this.holderNameController,
    required this.accountNumberController,
    required this.confirmAccountNumberController,
    required this.ifscController,
    required this.onChanged,
    required this.onChangePassbook,
    required this.onSaveAccount,
    required this.onSavePassbook,
  });

  final BankDetailsController controller;
  final TextEditingController holderNameController;
  final TextEditingController accountNumberController;
  final TextEditingController confirmAccountNumberController;
  final TextEditingController ifscController;
  final VoidCallback onChanged;
  final VoidCallback onChangePassbook;
  final VoidCallback onSaveAccount;
  final VoidCallback onSavePassbook;

  @override
  Widget build(BuildContext context) {
    final details = controller.details;

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            children: [
              if (details == null) ...[
                Text(
                  ProfileStrings.bankNotFoundBody,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppDimensions.space16),
              ],
              BankPayoutFormSection(
                currentAccountMasked: details?.accountNumberMasked,
                holderNameController: holderNameController,
                accountNumberController: accountNumberController,
                confirmAccountNumberController: confirmAccountNumberController,
                ifscController: ifscController,
                onChanged: onChanged,
              ),
              const SizedBox(height: AppDimensions.space20),
              BankPassbookSection(
                remoteImageUrl: details?.passbookImageUrl,
                pendingImage: controller.pendingPassbook,
                isPicking: controller.isPickingPassbook,
                onChangePhoto: onChangePassbook,
                onClearPending: controller.clearPendingPassbook,
                onSavePassbook: onSavePassbook,
                isSaving: controller.isSaving,
              ),
            ],
          ),
        ),
        PrimaryBottomBar(
          label: ProfileStrings.bankSaveAccountLabel,
          enabled: controller.canSaveAccount,
          isLoading: controller.isSaving,
          onPressed: onSaveAccount,
        ),
      ],
    );
  }
}
