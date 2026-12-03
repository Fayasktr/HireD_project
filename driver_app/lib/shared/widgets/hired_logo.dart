import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// HireD wordmark on a white card with a subtle shadow.
///
/// The source PNG has a white background, so it is always shown on a
/// white surface card instead of directly on tinted backgrounds.
class HireDLogo extends StatelessWidget {
  const HireDLogo({super.key, this.width = 200});

  final double width;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusLg);
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: radius,
        boxShadow: AppDimensions.elevation1,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Image.asset(
          'assets/logo.png',
          width: width,
          fit: BoxFit.contain,
          semanticLabel: 'HireD',
        ),
      ),
    );
  }
}
