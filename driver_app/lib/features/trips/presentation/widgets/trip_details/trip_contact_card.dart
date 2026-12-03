import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_circle_button.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:material_ui/material_ui.dart';

/// Trip contact with a prominent one-tap call button.
class TripContactCard extends StatelessWidget {
  const TripContactCard({
    super.key,
    required this.name,
    required this.companyLabel,
    required this.initials,
    required this.onCall,
    this.phone = '',
    this.email = '',
  });

  final String name;
  final String companyLabel;
  final String initials;
  final VoidCallback onCall;
  final String phone;
  final String email;

  @override
  Widget build(BuildContext context) {
    return TripSurfaceCard(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space16,
        vertical: AppDimensions.space12,
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.surfaceAlt,
            ),
            child: Text(
              initials,
              style: AppTextStyles.titleSmall(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.bodyLarge(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  companyLabel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
                if (phone.trim().isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    phone.trim(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
                if (email.trim().isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    email.trim(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          TripCircleButton(
            icon: Icons.phone_rounded,
            filled: true,
            size: 48,
            tooltip: TripsStrings.callContact,
            onPressed: onCall,
          ),
        ],
      ),
    );
  }
}
