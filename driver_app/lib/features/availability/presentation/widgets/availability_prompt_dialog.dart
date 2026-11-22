import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/material.dart';

enum AvailabilityPromptDecision { available, leave }

class AvailabilityPromptResult {
  const AvailabilityPromptResult({
    required this.decision,
    this.reason,
  });

  final AvailabilityPromptDecision decision;
  final String? reason;
}

/// Yes / No daily availability prompt with optional leave reason.
class AvailabilityPromptDialog extends StatefulWidget {
  const AvailabilityPromptDialog({
    super.key,
    required this.tomorrow,
    this.startWithLeaveReason = false,
  });

  final TomorrowAvailability tomorrow;
  final bool startWithLeaveReason;

  static Future<AvailabilityPromptResult?> show(
    BuildContext context, {
    required TomorrowAvailability tomorrow,
    bool startWithLeaveReason = false,
    bool barrierDismissible = true,
  }) {
    return showDialog<AvailabilityPromptResult>(
      context: context,
      barrierDismissible: barrierDismissible,
      barrierColor: AppColors.modalScrim,
      builder: (_) => AvailabilityPromptDialog(
        tomorrow: tomorrow,
        startWithLeaveReason: startWithLeaveReason,
      ),
    );
  }

  @override
  State<AvailabilityPromptDialog> createState() =>
      _AvailabilityPromptDialogState();
}

class _AvailabilityPromptDialogState extends State<AvailabilityPromptDialog> {
  late bool _askingReason = widget.startWithLeaveReason;
  final _reasonController = TextEditingController();

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surfaceCard,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      title: Text(
        _askingReason
            ? AvailabilityStrings.leaveReasonLabel
            : AvailabilityStrings.promptTitle,
        style: AppTextStyles.titleMedium(
          color: AppColors.textPrimary,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: _askingReason
          ? Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  AvailabilityStrings.promptForDate(widget.tomorrow.forDate),
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppDimensions.space12),
                TextField(
                  controller: _reasonController,
                  maxLength: SubmitLeaveRequestUseCase.maxReasonLength,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    hintText: AvailabilityStrings.leaveReasonHint,
                  ),
                ),
              ],
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AvailabilityStrings.promptForDate(widget.tomorrow.forDate),
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  AvailabilityStrings.promptBody,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
      actions: _askingReason
          ? [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text(AvailabilityStrings.cancel),
              ),
              FilledButton(
                onPressed: () {
                  final reason = _reasonController.text.trim();
                  Navigator.of(context).pop(
                    AvailabilityPromptResult(
                      decision: AvailabilityPromptDecision.leave,
                      reason: reason.isEmpty ? null : reason,
                    ),
                  );
                },
                child: const Text(AvailabilityStrings.submitLeave),
              ),
            ]
          : [
              TextButton(
                onPressed: () => setState(() => _askingReason = true),
                child: const Text(AvailabilityStrings.promptNo),
              ),
              FilledButton(
                onPressed: () {
                  Navigator.of(context).pop(
                    const AvailabilityPromptResult(
                      decision: AvailabilityPromptDecision.available,
                    ),
                  );
                },
                child: const Text(AvailabilityStrings.promptYes),
              ),
            ],
    );
  }
}
