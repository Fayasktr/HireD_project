import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Round badge holding a white check mark.
class CheckBadge extends StatelessWidget {
  const CheckBadge({super.key, this.color = AppColors.success});

  final Color color;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
      child: SizedBox.square(
        dimension: AppDimensions.checkBadgeSize,
        child: Center(child: SvgPicture.asset(AppAssets.check)),
      ),
    );
  }
}
