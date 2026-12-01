import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:material_ui/material_ui.dart';

class SelfieChecklist extends StatelessWidget {
  const SelfieChecklist({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: const [
        _CheckRow(text: TripsStrings.selfieTip1),
        SizedBox(height: AppDimensions.space8),
        _CheckRow(text: TripsStrings.selfieTip2),
      ],
    );
  }
}

class _CheckRow extends StatelessWidget {
  const _CheckRow({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Icon(Icons.check_circle, color: AppColors.success, size: 20),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: Text(
            text,
            style: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
          ),
        ),
      ],
    );
  }
}
