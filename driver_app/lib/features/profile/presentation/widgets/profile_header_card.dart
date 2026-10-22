import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:flutter/material.dart';

/// Profile summary card — avatar, name, driver id, status, phone, email.
///
/// No edit action (read-only profile shell).
class ProfileHeaderCard extends StatelessWidget {
  const ProfileHeaderCard({
    super.key,
    required this.driverName,
    required this.driverId,
    required this.isActive,
    this.phone,
    this.email,
  });

  final String driverName;
  final String driverId;
  final bool isActive;
  final String? phone;
  final String? email;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DecoratedBox(
                  decoration: const BoxDecoration(
                    color: AppColors.brandLight,
                    shape: BoxShape.circle,
                  ),
                  child: SizedBox.square(
                    dimension: AppDimensions.iconBadgeSize,
                    child: Center(
                      child: Text(
                        _initials(driverName),
                        style: AppTextStyles.titleMedium(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: AppDimensions.space16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        driverName,
                        style: AppTextStyles.titleMedium(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.space4),
                      Wrap(
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: AppDimensions.space8,
                        runSpacing: AppDimensions.space4,
                        children: [
                          Text(
                            '${ProfileStrings.driverIdLabel}: $driverId',
                            style: AppTextStyles.bodySmall(
                              color: AppColors.textMuted,
                            ),
                          ),
                          _AccountStatusChip(isActive: isActive),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (_hasContact) ...[
              const SizedBox(height: AppDimensions.space16),
              const Divider(height: 1, color: AppColors.borderDefault),
              const SizedBox(height: AppDimensions.space12),
              if (_hasPhone)
                _ContactRow(
                  icon: Icons.phone_outlined,
                  value: phone!.trim(),
                ),
              if (_hasPhone && _hasEmail)
                const SizedBox(height: AppDimensions.space8),
              if (_hasEmail)
                _ContactRow(
                  icon: Icons.mail_outline_rounded,
                  value: email!.trim(),
                ),
            ],
          ],
        ),
      ),
    );
  }

  bool get _hasPhone => phone != null && phone!.trim().isNotEmpty;

  bool get _hasEmail => email != null && email!.trim().isNotEmpty;

  bool get _hasContact => _hasPhone || _hasEmail;

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'DR';
    if (parts.length == 1) {
      return parts.first.substring(0, 1).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
}

class _AccountStatusChip extends StatelessWidget {
  const _AccountStatusChip({required this.isActive});

  final bool isActive;

  @override
  Widget build(BuildContext context) {
    final bg = isActive ? AppColors.successLight : AppColors.warningLight;
    final fg = isActive ? AppColors.successText : AppColors.warningText;
    final label =
        isActive ? ProfileStrings.activeBadge : ProfileStrings.pendingBadge;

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
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.circle, size: 6, color: fg),
            const SizedBox(width: AppDimensions.space4),
            Text(
              label,
              style: AppTextStyles.caption(
                color: fg,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ContactRow extends StatelessWidget {
  const _ContactRow({
    required this.icon,
    required this.value,
  });

  final IconData icon;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: AppColors.textMuted),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: Text(
            value,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textSecondary,
            ),
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}
