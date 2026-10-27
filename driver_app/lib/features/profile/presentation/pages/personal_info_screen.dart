import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_detail_row.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_identity_header.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:flutter/material.dart';

/// Profile → Personal info (read-only identity + contact).
class PersonalInfoScreen extends StatefulWidget {
  const PersonalInfoScreen({
    super.key,
    required this.controller,
    this.profileImageUrl,
  });

  final PersonalInfoController controller;

  /// From `AuthUserBloc` / `/driver-auth/me` — not returned by personal-info API.
  final String? profileImageUrl;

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
  });

  final PersonalInfoController controller;
  final String? profileImageUrl;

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
                    icon: Icons.phone_outlined,
                    label: ProfileStrings.labelPhone,
                    value: info.phone,
                  ),
                  PersonalInfoDetailRow(
                    icon: Icons.mail_outline_rounded,
                    label: ProfileStrings.labelEmail,
                    value: info.email,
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
        ],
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
