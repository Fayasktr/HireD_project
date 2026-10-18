import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:flutter/material.dart';

/// Profile → Personal info.
class PersonalInfoScreen extends StatefulWidget {
  const PersonalInfoScreen({
    super.key,
    required this.controller,
  });

  final PersonalInfoController controller;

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
              ),
          };
        },
      ),
    );
  }
}

class _LoadedPersonalInfo extends StatelessWidget {
  const _LoadedPersonalInfo({required this.controller});

  final PersonalInfoController controller;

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
          AppDimensions.space8,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderDefault),
            ),
            child: Padding(
              padding: const EdgeInsets.all(AppDimensions.space16),
              child: Column(
                children: [
                  ProfileFieldRow(
                    label: ProfileStrings.labelFullName,
                    value: info.fullName,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelDriverCode,
                    value: info.driverCode,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelEmail,
                    value: info.email,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelPhone,
                    value: info.phone,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelStatus,
                    value: _statusLabel(info.status),
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelMemberSince,
                    value: _formatLocalDate(info.createdAt),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _statusLabel(DriverAccountStatus status) {
    return switch (status) {
      DriverAccountStatus.pendingOnboarding => 'Pending onboarding',
      DriverAccountStatus.pendingReview => 'Pending review',
      DriverAccountStatus.active => 'Active',
      DriverAccountStatus.suspended => 'Suspended',
      DriverAccountStatus.unknown => ProfileStrings.notProvided,
    };
  }

  String _formatLocalDate(DateTime utc) {
    final local = utc.toLocal();
    final day = local.day.toString().padLeft(2, '0');
    final month = local.month.toString().padLeft(2, '0');
    return '$day/$month/${local.year}';
  }
}
