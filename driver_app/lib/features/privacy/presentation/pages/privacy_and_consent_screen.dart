import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_circle_button.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/privacy/presentation/content/privacy_strings.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';
import 'package:geolocator/geolocator.dart';
import 'package:url_launcher/url_launcher.dart';

/// Privacy and consent — review consent, data use, and permissions.
class PrivacyAndConsentScreen extends StatefulWidget {
  const PrivacyAndConsentScreen({super.key});

  @override
  State<PrivacyAndConsentScreen> createState() =>
      _PrivacyAndConsentScreenState();
}

class _PrivacyAndConsentScreenState extends State<PrivacyAndConsentScreen> {
  static const String _privacyPolicyUrl =
      'https://sites.google.com/view/hired-privacy-policy/home';

  bool _dataExpanded = false;
  bool _permissionsExpanded = false;

  Future<void> _openPrivacyPolicy() async {
    final uri = Uri.parse(_privacyPolicyUrl);
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  Future<void> _openPhoneSettings() async {
    try {
      await Geolocator.openAppSettings();
    } catch (_) {
      if (!mounted) return;
      AppSnackBar.error(context, PrivacyStrings.settingsError);
    }
  }

  void _showWithdrawDialog() {
    showDialog<void>(
      context: context,
      barrierColor: AppColors.overlayScrim,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        ),
        backgroundColor: AppColors.surface,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 320),
          child: Padding(
            padding: const EdgeInsets.all(AppDimensions.space24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: AppDimensions.iconHero,
                  height: AppDimensions.iconHero,
                  decoration: const BoxDecoration(
                    color: AppColors.errorLight,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.warning_amber_outlined,
                    color: AppColors.errorText,
                    size: AppDimensions.iconMd,
                  ),
                ),
                const SizedBox(height: AppDimensions.space16),
                Text(
                  PrivacyStrings.withdrawDialogTitle,
                  style: AppTextStyles.titleMedium(),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  PrivacyStrings.withdrawDialogBody,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppDimensions.space24),
                AppButton(
                  label: PrivacyStrings.withdrawUnderstood,
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leadingWidth: 64,
        leading: Center(
          child: AppCircleButton(
            icon: Icons.chevron_left_rounded,
            tooltip: PrivacyStrings.backTooltip,
            onPressed: () => Navigator.of(context).pop(),
          ),
        ),
        title: Text(
          PrivacyStrings.title,
          style: AppTextStyles.titleSmall(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space16,
          AppDimensions.screenPaddingH,
          AppDimensions.space40,
        ),
        children: [
          _ConsentSummaryCard(onReadPolicy: _openPrivacyPolicy),
          const SizedBox(height: AppDimensions.space16),
          AppSurfaceCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _SectionAccordion(
                  title: PrivacyStrings.dataUsageTitle,
                  icon: Icons.shield_outlined,
                  expanded: _dataExpanded,
                  onTap: () => setState(() {
                    _dataExpanded = !_dataExpanded;
                    if (_dataExpanded) _permissionsExpanded = false;
                  }),
                  child: Column(
                    children: [
                      _DetailRow(
                        title: PrivacyStrings.documentsTitle,
                        body: PrivacyStrings.documentsBody,
                      ),
                      const Divider(
                        height: 1,
                        color: AppColors.divider,
                        indent: 16,
                        endIndent: 16,
                      ),
                      _DetailRow(
                        title: PrivacyStrings.locationTitle,
                        body: PrivacyStrings.locationBody,
                      ),
                      const Divider(
                        height: 1,
                        color: AppColors.divider,
                        indent: 16,
                        endIndent: 16,
                      ),
                      _DetailRow(
                        title: PrivacyStrings.selfieTitle,
                        body: PrivacyStrings.selfieBody,
                      ),
                    ],
                  ),
                ),
                const Divider(
                  height: 1,
                  color: AppColors.divider,
                  indent: 16,
                  endIndent: 16,
                ),
                _SectionAccordion(
                  title: PrivacyStrings.permissionsTitle,
                  icon: Icons.phonelink_lock_outlined,
                  expanded: _permissionsExpanded,
                  onTap: () => setState(() {
                    _permissionsExpanded = !_permissionsExpanded;
                    if (_permissionsExpanded) _dataExpanded = false;
                  }),
                  child: Column(
                    children: [
                      _PermissionRow(
                        title: PrivacyStrings.permissionLocation,
                        subtitle: PrivacyStrings.permissionLocationSubtitle,
                        allowed: true,
                      ),
                      const Divider(
                        height: 1,
                        color: AppColors.divider,
                        indent: 16,
                        endIndent: 16,
                      ),
                      _PermissionRow(
                        title: PrivacyStrings.permissionCamera,
                        subtitle: PrivacyStrings.permissionCameraSubtitle,
                        allowed: true,
                      ),
                      const Divider(
                        height: 1,
                        color: AppColors.divider,
                        indent: 16,
                        endIndent: 16,
                      ),
                      _PermissionRow(
                        title: PrivacyStrings.permissionPhotos,
                        subtitle: PrivacyStrings.permissionPhotosSubtitle,
                        allowed: true,
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(
                          AppDimensions.space16,
                          AppDimensions.space8,
                          AppDimensions.space16,
                          AppDimensions.space16,
                        ),
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: TextButton(
                            onPressed: _openPhoneSettings,
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.textLink,
                              padding: EdgeInsets.zero,
                              minimumSize: const Size(0, 44),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  PrivacyStrings.openPhoneSettings,
                                  style: AppTextStyles.bodyMedium(
                                    color: AppColors.textLink,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(width: AppDimensions.space4),
                                const Icon(
                                  Icons.open_in_new_rounded,
                                  size: AppDimensions.iconXs,
                                  color: AppColors.primary,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppDimensions.space24),
          AppSurfaceCard(
            borderColor: AppColors.errorBorder,
            onTap: _showWithdrawDialog,
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: AppColors.errorLight,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                  child: const Icon(
                    Icons.delete_outline_rounded,
                    color: AppColors.errorText,
                    size: AppDimensions.iconSm,
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Text(
                    PrivacyStrings.withdrawTitle,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.errorText,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const Icon(
                  Icons.chevron_right_rounded,
                  color: AppColors.errorText,
                  size: AppDimensions.iconSm,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ConsentSummaryCard extends StatelessWidget {
  const _ConsentSummaryCard({required this.onReadPolicy});

  final VoidCallback onReadPolicy;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AppStatusBadge(
            label: PrivacyStrings.consentBadge,
            tone: AppStatusTone.success,
            icon: Icons.verified_user_outlined,
          ),
          const SizedBox(height: AppDimensions.space12),
          Text(
            PrivacyStrings.consentTitle,
            style: AppTextStyles.titleSmall(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            PrivacyStrings.consentBody,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                PrivacyStrings.policyVersionLabel,
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
              ),
              Text(
                PrivacyStrings.policyVersionValue,
                style: AppTextStyles.dataMono(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space12),
          TextButton(
            onPressed: onReadPolicy,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.textLink,
              padding: EdgeInsets.zero,
              minimumSize: const Size(0, 44),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  PrivacyStrings.readPolicy,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textLink,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(width: AppDimensions.space4),
                const Icon(
                  Icons.open_in_new_rounded,
                  size: AppDimensions.iconXs,
                  color: AppColors.primary,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionAccordion extends StatelessWidget {
  const _SectionAccordion({
    required this.title,
    required this.icon,
    required this.expanded,
    required this.onTap,
    required this.child,
  });

  final String title;
  final IconData icon;
  final bool expanded;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 56),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
              ),
              child: Row(
                children: [
                  Icon(icon, size: AppDimensions.iconSm, color: AppColors.primary),
                  const SizedBox(width: AppDimensions.space12),
                  Expanded(
                    child: Text(
                      title,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  AnimatedRotation(
                    turns: expanded ? 0.5 : 0,
                    duration: const Duration(milliseconds: 200),
                    child: const Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: AppColors.textSecondary,
                      size: AppDimensions.iconMd,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (expanded) child,
      ],
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.space16,
        AppDimensions.space12,
        AppDimensions.space16,
        AppDimensions.space12,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            body,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _PermissionRow extends StatelessWidget {
  const _PermissionRow({
    required this.title,
    required this.subtitle,
    required this.allowed,
  });

  final String title;
  final String subtitle;
  final bool allowed;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space16,
        vertical: AppDimensions.space12,
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  subtitle,
                  style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          AppStatusBadge(
            label: allowed
                ? PrivacyStrings.allowed
                : PrivacyStrings.notAllowed,
            tone: allowed ? AppStatusTone.success : AppStatusTone.warning,
            icon: allowed
                ? Icons.check_circle_outline_rounded
                : Icons.block_outlined,
          ),
        ],
      ),
    );
  }
}
