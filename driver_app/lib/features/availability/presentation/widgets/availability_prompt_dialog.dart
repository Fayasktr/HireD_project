import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:fpdart/fpdart.dart' hide State;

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
///
/// Layout matches [AppAlertDialog]: icon, copy stack, equal-width action row.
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
  bool get isToday => widget.tomorrow.forDate.eqvDay(DateTime.now());

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
      ),
      child: Material(
        color: AppColors.surfaceCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          side: const BorderSide(color: AppColors.borderDefault),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppDimensions.space20,
            AppDimensions.space12,
            AppDimensions.space12,
            AppDimensions.space16,
          ),
          child: _askingReason ? _buildLeaveReason() : _buildPrompt(),
        ),
      ),
    );
  }

  void _close() => Navigator.of(context).pop();

  Widget _buildHeader({
    required Color iconBackground,
    required IconData icon,
    required Color iconColor,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _PromptIcon(
          background: iconBackground,
          icon: icon,
          iconColor: iconColor,
        ),
        const Spacer(),
        IconButton(
          key: const Key('availability-prompt-close'),
          tooltip: AvailabilityStrings.closePrompt,
          onPressed: _close,
          visualDensity: VisualDensity.compact,
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints.tightFor(width: 40, height: 40),
          icon: const Icon(Icons.close_rounded, color: AppColors.textSecondary),
        ),
      ],
    );
  }

  Widget _buildPrompt() {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildHeader(
          iconBackground: AppColors.brandLight,
          icon: Icons.event_available_rounded,
          iconColor: AppColors.primary,
        ),
        const SizedBox(height: AppDimensions.space12),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.space8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                AvailabilityStrings.promptTitle(isToday),
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: AppDimensions.space4),
              Text(
                AvailabilityStrings.promptForDate(widget.tomorrow.forDate),
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                AvailabilityStrings.promptBody(isToday),
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppDimensions.space24),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.space8),
          child: Row(
            children: [
              Expanded(
                child: _SecondaryActionButton(
                  label: AvailabilityStrings.promptNo,
                  onPressed: () => setState(() => _askingReason = true),
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: _PrimaryActionButton(
                  label: AvailabilityStrings.promptYes,
                  onPressed: () {
                    Navigator.of(context).pop(
                      const AvailabilityPromptResult(
                        decision: AvailabilityPromptDecision.available,
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildLeaveReason() {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildHeader(
          iconBackground: AppColors.warningLight,
          icon: Icons.event_busy_rounded,
          iconColor: AppColors.warningDark,
        ),
        const SizedBox(height: AppDimensions.space12),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.space8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                AvailabilityStrings.leaveReasonLabel,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: AppDimensions.space4),
              Text(
                AvailabilityStrings.promptForDate(widget.tomorrow.forDate),
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              const SizedBox(height: AppDimensions.space12),
              TextField(
                controller: _reasonController,
                maxLength: SubmitLeaveRequestUseCase.maxReasonLength,
                maxLines: 3,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  hintText: AvailabilityStrings.leaveReasonHint,
                  filled: true,
                  fillColor: AppColors.surfaceContainerLow,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    borderSide: const BorderSide(color: AppColors.borderDefault),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    borderSide: const BorderSide(color: AppColors.borderDefault),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    borderSide:
                        const BorderSide(color: AppColors.primary, width: 1.5),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppDimensions.space16),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.space8),
          child: Row(
            children: [
              Expanded(
                child: _SecondaryActionButton(
                  label: AvailabilityStrings.cancel,
                  onPressed: () {
                    if (widget.startWithLeaveReason) {
                      _close();
                    } else {
                      setState(() => _askingReason = false);
                    }
                  },
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: _PrimaryActionButton(
                  label: AvailabilityStrings.submitLeave,
                  onPressed: () {
                    final reason = _reasonController.text.trim();
                    Navigator.of(context).pop(
                      AvailabilityPromptResult(
                        decision: AvailabilityPromptDecision.leave,
                        reason: reason.isEmpty ? null : reason,
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _PromptIcon extends StatelessWidget {
  const _PromptIcon({
    required this.background,
    required this.icon,
    required this.iconColor,
  });

  final Color background;
  final IconData icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: SizedBox.square(
        dimension: 44,
        child: Icon(
          icon,
          color: iconColor,
          size: AppDimensions.iconMd,
        ),
      ),
    );
  }
}

class _SecondaryActionButton extends StatelessWidget {
  const _SecondaryActionButton({
    required this.label,
    required this.onPressed,
  });

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return OutlinedButton(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.textPrimary,
        side: const BorderSide(color: AppColors.borderStrong),
        padding: const EdgeInsets.symmetric(vertical: AppDimensions.space12),
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        ),
      ),
      child: Text(
        label,
        style: AppTextStyles.buttonMedium(
          color: AppColors.textPrimary,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _PrimaryActionButton extends StatelessWidget {
  const _PrimaryActionButton({
    required this.label,
    required this.onPressed,
  });

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: AppColors.onPrimary,
        padding: const EdgeInsets.symmetric(vertical: AppDimensions.space12),
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        ),
      ),
      child: Text(
        label,
        textAlign: TextAlign.center,
        style: AppTextStyles.buttonMedium(
          color: AppColors.onPrimary,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
