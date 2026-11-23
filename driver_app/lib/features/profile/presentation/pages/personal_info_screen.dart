import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/pages/change_password_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/edit_email_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/edit_phone_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/verify_contact_otp_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_detail_row.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_identity_header.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/widgets/app_alert_dialog.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Profile → Personal info (identity + editable contact / password).
class PersonalInfoScreen extends StatefulWidget {
  const PersonalInfoScreen({
    super.key,
    required this.controller,
    this.profileImageUrl,
    this.updateContact,
  });

  final PersonalInfoController controller;

  /// From `AuthUserBloc` / `/driver-auth/me` — not returned by personal-info API.
  final String? profileImageUrl;

  /// Optional inject for tests; otherwise resolved via [ProfileInjector].
  final UpdateDriverContact? updateContact;

  @override
  State<PersonalInfoScreen> createState() => _PersonalInfoScreenState();
}

class _PersonalInfoScreenState extends State<PersonalInfoScreen> {
  @override
  void initState() {
    super.initState();
    widget.controller.load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.personalInfoTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: ListenableBuilder(
        listenable: widget.controller,
        builder: (context, _) {
          final controller = widget.controller;
          return switch (controller.phase) {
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
                title: ProfileStrings.notFoundTitle,
                body: ProfileStrings.notFoundBody,
              ),
            ProfileLoadPhase.loaded => _LoadedPersonalInfo(
                controller: controller,
                profileImageUrl: widget.profileImageUrl,
                updateContact: widget.updateContact,
              ),
          };
        },
      ),
    );
  }
}

class _LoadedPersonalInfo extends StatelessWidget {
  const _LoadedPersonalInfo({
    required this.controller,
    this.profileImageUrl,
    this.updateContact,
  });

  final PersonalInfoController controller;
  final String? profileImageUrl;
  final UpdateDriverContact? updateContact;

  UpdateDriverContact get _updateContact =>
      updateContact ?? ProfileInjector.createUpdateDriverContact();

  Future<void> _editPhone(BuildContext context) async {
    final info = controller.info;
    if (info == null) return;

    final updated = await Navigator.push<String>(
      context,
      MaterialPageRoute<String>(
        builder: (_) => EditPhoneScreen(
          updateContact: _updateContact,
          currentPhone: info.phone,
        ),
      ),
    );
    if (!context.mounted || updated == null) return;

    final driver = context.read<AuthUserBloc>().state.driverOrNull;
    if (driver != null) {
      context.read<AuthUserBloc>().add(
            AuthUserDriverUpdated(driver.copyWith(phone: updated)),
          );
    }
    await controller.refresh();
  }

  Future<void> _editEmail(BuildContext context) async {
    final info = controller.info;
    if (info == null) return;

    final updated = await Navigator.push<String>(
      context,
      MaterialPageRoute<String>(
        builder: (_) => EditEmailScreen(
          updateContact: _updateContact,
          currentEmail: info.email,
        ),
      ),
    );
    if (!context.mounted || updated == null) return;
    await _onEmailVerified(context, updated);
  }

  Future<void> _verifyEmail(BuildContext context) async {
    final info = controller.info;
    if (info == null) return;

    final email = info.email?.trim();
    if (email == null || email.isEmpty) {
      await _editEmail(context);
      return;
    }

    final sendOtp = await AppAlertDialog.show(
      context,
      title: ProfileStrings.verifyEmailDialogTitle,
      description: ProfileStrings.verifyEmailDialogBody(email),
      cancelText: ProfileStrings.verifyEmailChangeCta,
      confirmText: ProfileStrings.verifyEmailSendCta,
      priority: AppAlertPriority.normal,
      icon: Icons.mark_email_unread_outlined,
    );

    if (!context.mounted || sendOtp == null) return;

    if (!sendOtp) {
      await _editEmail(context);
      return;
    }

    await _sendOtpToCurrentEmail(context, email);
  }

  Future<void> _sendOtpToCurrentEmail(
    BuildContext context,
    String email,
  ) async {
    final contact = _updateContact;

    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );

    final outcome = await contact.sendEmailOtp(
      email,
      currentEmail: email,
      allowUnchanged: true,
    );

    if (!context.mounted) return;
    Navigator.of(context, rootNavigator: true).pop();

    final canContinue = await outcome.fold(
      (failure) async {
        AppSnackBar.error(
          context,
          failure.message.isNotEmpty
              ? failure.message
              : ProfileStrings.otpSendFailed,
        );
        return false;
      },
      (_) async => true,
    );
    if (!context.mounted || !canContinue) return;

    final verified = await Navigator.push<bool>(
      context,
      MaterialPageRoute<bool>(
        builder: (_) => VerifyContactOtpScreen.email(
          email: email,
          updateContact: contact,
        ),
      ),
    );
    if (!context.mounted || verified != true) return;
    await _onEmailVerified(context, email);
  }

  Future<void> _onEmailVerified(BuildContext context, String email) async {
    final driver = context.read<AuthUserBloc>().state.driverOrNull;
    if (driver != null) {
      context.read<AuthUserBloc>().add(
            AuthUserDriverUpdated(driver.copyWith(email: email)),
          );
    }
    await controller.refresh();
  }

  void _changePassword(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => ChangePasswordScreen(
          changePassword: ProfileInjector.createChangeDriverPassword(),
          registeredPhone: controller.info?.phone,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final info = controller.info;
    if (info == null) {
      return ProfileErrorView(
        title: ProfileStrings.errorTitle,
        body: ProfileStrings.errorBody,
        onRetry: controller.retry,
      );
    }

    return RefreshIndicator(
      onRefresh: controller.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space16,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        children: [
          PersonalInfoIdentityHeader(
            fullName: info.fullName,
            driverCode: info.driverCode,
            status: info.status,
            profileImageUrl: profileImageUrl,
          ),
          const SizedBox(height: AppDimensions.space24),
          Text(
            ProfileStrings.personalInfoAccountDetails,
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderDefault),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
              ),
              child: Column(
                children: [
                  PersonalInfoDetailRow(
                    icon: Icons.badge_outlined,
                    label: ProfileStrings.driverTypeLabel,
                    value: switch (info.driverType) {
                      DriverType.salaried =>
                        ProfileStrings.driverTypeSalaried,
                      DriverType.commission =>
                        ProfileStrings.driverTypeCommission,
                      DriverType.outsourced =>
                        ProfileStrings.driverTypeOutsourced,
                    },
                  ),
                  PersonalInfoDetailRow(
                    icon: Icons.phone_outlined,
                    label: ProfileStrings.labelPhone,
                    value: info.phone,
                    onTap: () => _editPhone(context),
                  ),
                  PersonalInfoDetailRow(
                    icon: Icons.mail_outline_rounded,
                    label: ProfileStrings.labelEmail,
                    value: info.email,
                    onTap: info.emailVerified || !_hasEmail(info.email)
                        ? () => _editEmail(context)
                        : null,
                    subtitle: _hasEmail(info.email)
                        ? _emailStatusChip(info.emailVerified)
                        : null,
                    trailing: info.emailVerified
                        ? null
                        : TextButton(
                            onPressed: () => _verifyEmail(context),
                            child: Text(ProfileStrings.verifyEmailCta),
                          ),
                  ),
                  PersonalInfoDetailRow(
                    icon: Icons.calendar_today_outlined,
                    label: ProfileStrings.labelMemberSince,
                    value: _formatLocalDate(info.createdAt),
                    showDivider: false,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space20),
          Text(
            ProfileStrings.personalInfoSecurity,
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderDefault),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
              ),
              child: PersonalInfoDetailRow(
                icon: Icons.lock_outline_rounded,
                label: ProfileStrings.labelPassword,
                value: ProfileStrings.passwordMasked,
                showDivider: false,
                onTap: () => _changePassword(context),
              ),
            ),
          ),
        ],
      ),
    );
  }

  bool _hasEmail(String? email) =>
      email != null && email.trim().isNotEmpty;

  Widget _emailStatusChip(bool verified) {
    final bg = verified ? AppColors.successLight : AppColors.warningLight;
    final fg = verified ? AppColors.successText : AppColors.warningText;
    final label = verified
        ? ProfileStrings.emailVerifiedBadge
        : ProfileStrings.emailUnverifiedBadge;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space2,
        ),
        child: Text(
          label,
          style: AppTextStyles.caption(
            color: fg,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  String _formatLocalDate(DateTime utc) {
    final local = utc.toLocal();
    final day = local.day.toString().padLeft(2, '0');
    final month = local.month.toString().padLeft(2, '0');
    return '$day/$month/${local.year}';
  }
}
