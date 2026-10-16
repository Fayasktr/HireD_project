import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/di/concern_injector.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/concern/presentation/models/concern_ui_models.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_description_field.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_info_banner.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_reason_selector.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_sheet_scaffold.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_success_sheet.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_trip_summary_card.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Emergency concern form as a modal bottom sheet.
class EmergencyConcernSheet extends StatefulWidget {
  const EmergencyConcernSheet({super.key, required this.trip, this.controller});

  final Trip trip;
  final ConcernFormController? controller;

  /// Opens the form sheet, then the shared success sheet on submit.
  static Future<void> show(BuildContext context, {required Trip trip}) async {
    final submitted = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => EmergencyConcernSheet(trip: trip),
    );
    if (submitted == true && context.mounted) {
      await ConcernSuccessSheet.show(context);
    }
  }

  @override
  State<EmergencyConcernSheet> createState() => _EmergencyConcernSheetState();
}

class _EmergencyConcernSheetState extends State<EmergencyConcernSheet> {
  late final ConcernFormController _controller;
  late final TextEditingController _descriptionController;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller =
        widget.controller ??
        ConcernInjector.formController(
          trip: widget.trip,
          type: ConcernType.emergency,
        );
    _descriptionController = TextEditingController(
      text: _ownsController ? '' : _controller.description,
    );
    _controller.addListener(_onControllerChanged);
  }

  void _onControllerChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerChanged);
    _descriptionController.dispose();
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  EmergencyConcernReason? get _selectedReason {
    final code = _controller.selectedReason;
    if (code == null) return null;
    for (final reason in EmergencyConcernReason.values) {
      if (reason.apiValue == code) return reason;
    }
    return null;
  }

  Future<void> _submit() async {
    if (!_controller.canSubmit || _controller.isSubmitting) return;
    FocusScope.of(context).unfocus();

    final result = await _controller.submit();
    if (!mounted) return;

    result.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) => Navigator.pop(context, true),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ConcernSheetScaffold(
      title: ConcernStrings.emergencyTitle,
      actionLabel: ConcernStrings.submitEmergency,
      actionEnabled: _controller.canSubmit,
      actionLoading: _controller.isSubmitting,
      onAction: _submit,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ConcernTripSummaryCard(trip: widget.trip),
          const SizedBox(height: AppDimensions.space16),
          Text(
            ConcernStrings.emergencySubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space16),
          const ConcernInfoBanner(
            message: ConcernStrings.emergencyInfoBanner,
            tone: ConcernBannerTone.emergency,
          ),
          const SizedBox(height: AppDimensions.space20),
          Text(
            ConcernStrings.selectReason,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          ConcernReasonSelector<EmergencyConcernReason>(
            options: EmergencyConcernReason.values,
            selected: _selectedReason,
            labelOf: (reason) => reason.label,
            iconOf: (reason) => reason.icon,
            onSelected: (reason) => _controller.selectReason(reason.apiValue),
          ),
          const SizedBox(height: AppDimensions.space20),
          ConcernDescriptionField(
            controller: _descriptionController,
            onChanged: _controller.updateDescription,
          ),
        ],
      ),
    );
  }
}
