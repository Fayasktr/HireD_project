import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/view_models/outcome_presentation.dart';
import 'package:flutter/material.dart';

/// Shared outcome pill for History list cards and details header.
class OutcomeBadge extends StatelessWidget {
  const OutcomeBadge({
    super.key,
    required this.presentation,
  });

  final OutcomePresentation presentation;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space10),
      decoration: BoxDecoration(
        color: presentation.fillColor,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: presentation.dotColor,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: AppDimensions.space6),
          Text(
            presentation.label,
            style: AppTextStyles.statusBadge(color: presentation.textColor),
          ),
        ],
      ),
    );
  }
}
