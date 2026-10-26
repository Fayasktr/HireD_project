import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:flutter/material.dart';

/// Profile summary card — avatar (with optional edit), name, id, status, contact.
class ProfileHeaderCard extends StatelessWidget {
  const ProfileHeaderCard({
    super.key,
    required this.driverName,
    required this.driverId,
    required this.isActive,
    this.phone,
    this.email,
    this.profileImageUrl,
    this.isUploadingPhoto = false,
    this.onEditPhoto,
  });

  final String driverName;
  final String driverId;
  final bool isActive;
  final String? phone;
  final String? email;
  final String? profileImageUrl;
  final bool isUploadingPhoto;
  final VoidCallback? onEditPhoto;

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
                _Avatar(
                  driverName: driverName,
                  profileImageUrl: profileImageUrl,
                  isUploading: isUploadingPhoto,
                  onEditPhoto: onEditPhoto,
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
}

class _Avatar extends StatelessWidget {
  const _Avatar({
    required this.driverName,
    required this.profileImageUrl,
    required this.isUploading,
    required this.onEditPhoto,
  });

  final String driverName;
  final String? profileImageUrl;
  final bool isUploading;
  final VoidCallback? onEditPhoto;

  @override
  Widget build(BuildContext context) {
    final url = profileImageUrl?.trim();
    final hasUrl = url != null && url.isNotEmpty;

    return SizedBox.square(
      dimension: AppDimensions.iconBadgeSize,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          DecoratedBox(
            decoration: const BoxDecoration(
              color: AppColors.brandLight,
              shape: BoxShape.circle,
            ),
            child: ClipOval(
              child: SizedBox.square(
                dimension: AppDimensions.iconBadgeSize,
                child: hasUrl
                    ? Image.network(
                        url,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => _Initials(driverName),
                      )
                    : _Initials(driverName),
              ),
            ),
          ),
          if (isUploading)
            const DecoratedBox(
              decoration: BoxDecoration(
                color: Color(0x66000000),
                shape: BoxShape.circle,
              ),
              child: Center(
                child: SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.onPrimary,
                  ),
                ),
              ),
            ),
          if (onEditPhoto != null)
            Positioned(
              right: -2,
              bottom: -2,
              child: Semantics(
                button: true,
                label: ProfileStrings.editProfilePhoto,
                child: Material(
                  color: AppColors.primary,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: isUploading ? null : onEditPhoto,
                    child: const SizedBox.square(
                      dimension: 28,
                      child: Icon(
                        Icons.edit_rounded,
                        size: 14,
                        color: AppColors.onPrimary,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _Initials extends StatelessWidget {
  const _Initials(this.driverName);

  final String driverName;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Text(
        _initials(driverName),
        style: AppTextStyles.titleMedium(
          color: AppColors.primary,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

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
