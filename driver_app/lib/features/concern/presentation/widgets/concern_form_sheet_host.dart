import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/di/concern_injector.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_description_field.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_info_banner.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_reason_selector.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_sheet_scaffold.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_success_sheet.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_trip_summary_card.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/material.dart';

/// Shared modal presentation for concern form sheets.
///
/// Returns `true` when the concern was submitted successfully.
///
/// Sheet result: `true` = success, [String] = failure message, else dismissed.
Future<bool> showConcernFormSheet({
  required BuildContext context,
  required WidgetBuilder builder,
}) async {
  final outcome = await showModalBottomSheet<Object>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.surfaceCard,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(
        top: Radius.circular(AppDimensions.sheetTopRadius),
      ),
    ),
    builder: builder,
  );
  if (!context.mounted) return false;
  if (outcome == true) {
    await ConcernSuccessSheet.show(context);
    return true;
  }
  if (outcome is String) {
    await ConcernSuccessSheet.showFailure(context, message: outcome);
  }
  return false;
}

/// One selectable reason option for the shared form host.
class ConcernReasonOption {
  const ConcernReasonOption({
    required this.apiValue,
    required this.label,
    required this.icon,
  });

  final String apiValue;
  final String label;
  final IconData icon;
}

/// Shared pre-trip / emergency form body (reduces sheet duplication).
class ConcernFormSheetHost extends StatefulWidget {
  const ConcernFormSheetHost({
    super.key,
    required this.trip,
    required this.type,
    required this.title,
    required this.actionLabel,
    required this.subtitle,
    required this.infoMessage,
    required this.reasonOptions,
    this.infoTone = ConcernBannerTone.info,
    this.controller,
  });

  final Trip trip;
  final ConcernType type;
  final String title;
  final String actionLabel;
  final String subtitle;
  final String infoMessage;
  final ConcernBannerTone infoTone;
  final List<ConcernReasonOption> reasonOptions;
  final ConcernFormController? controller;

  @override
  State<ConcernFormSheetHost> createState() => _ConcernFormSheetHostState();
}

class _ConcernFormSheetHostState extends State<ConcernFormSheetHost> {
  late final ConcernFormController _controller;
  late final TextEditingController _descriptionController;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller =
        widget.controller ??
        ConcernInjector.formController(trip: widget.trip, type: widget.type);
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

  ConcernReasonOption? get _selectedOption {
    final code = _controller.selectedReason;
    if (code == null) return null;
    for (final option in widget.reasonOptions) {
      if (option.apiValue == code) return option;
    }
    return null;
  }

  Future<void> _submit() async {
    if (!_controller.canSubmit || _controller.isSubmitting) return;
    FocusScope.of(context).unfocus();

    final result = await _controller.submit();
    if (!mounted) return;

    result.fold(
      (failure) => Navigator.pop(context, failure.message),
      (_) => Navigator.pop(context, true),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ConcernSheetScaffold(
      title: widget.title,
      actionLabel: widget.actionLabel,
      actionEnabled: _controller.canSubmit,
      actionLoading: _controller.isSubmitting,
      onAction: _submit,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          RepaintBoundary(child: ConcernTripSummaryCard(trip: widget.trip)),
          const SizedBox(height: AppDimensions.space16),
          Text(
            widget.subtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space16),
          ConcernInfoBanner(message: widget.infoMessage, tone: widget.infoTone),
          const SizedBox(height: AppDimensions.space20),
          Text(
            ConcernStrings.selectReason,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          ConcernReasonSelector<ConcernReasonOption>(
            options: widget.reasonOptions,
            selected: _selectedOption,
            labelOf: (option) => option.label,
            iconOf: (option) => option.icon,
            onSelected: (option) => _controller.selectReason(option.apiValue),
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
