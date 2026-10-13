import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_ui_controller.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_calendar.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_footer.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_header.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_legend.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_marked_section.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_status_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Availability tab. Renders [AvailabilityUiController] and forwards taps.
class AvailabilityScreen extends StatefulWidget {
  const AvailabilityScreen({super.key, this.controller});

  final AvailabilityUiController? controller;

  @override
  State<AvailabilityScreen> createState() => _AvailabilityScreenState();
}

class _AvailabilityScreenState extends State<AvailabilityScreen> {
  late final AvailabilityUiController _controller;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller = widget.controller ?? AvailabilityUiController();
    _controller.addListener(_onChanged);
  }

  @override
  void dispose() {
    _controller.removeListener(_onChanged);
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  void _onChanged() {
    if (!mounted) return;
    setState(() {});
  }

  void _save() {
    _controller.save();
    if (!mounted) return;
    AppSnackBar.success(context, AvailabilityStrings.changesSaved);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        bottom: false,
        child: switch (_controller.status) {
          AvailabilityScreenStatus.loading => const AvailabilityLoadingView(),
          AvailabilityScreenStatus.error => AvailabilityErrorView(
              message: _controller.errorMessage,
              onRetry: _controller.retry,
            ),
          AvailabilityScreenStatus.ready => _AvailabilityContent(
              controller: _controller,
              onSave: _save,
            ),
        },
      ),
    );
  }
}

class _AvailabilityContent extends StatelessWidget {
  const _AvailabilityContent({
    required this.controller,
    required this.onSave,
  });

  final AvailabilityUiController controller;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.space12,
              AppDimensions.space16,
              AppDimensions.space12,
              AppDimensions.space16,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const AvailabilityHeader(),
                const SizedBox(height: AppDimensions.space16),
                AvailabilityCalendar(
                  monthLabel: controller.monthLabel,
                  cells: controller.monthCells,
                  onPreviousMonth: controller.showPreviousMonth,
                  onNextMonth: controller.showNextMonth,
                  onDayTapped: controller.toggleDay,
                ),
                const SizedBox(height: AppDimensions.space12),
                const AvailabilityLegend(),
                const SizedBox(height: AppDimensions.space16),
                AvailabilityMarkedSection(
                  dates: controller.pendingDates,
                  onRemove: controller.removeDate,
                ),
              ],
            ),
          ),
        ),
        if (controller.hasUnsavedChanges)
          AvailabilityFooter(
            selectedCount: controller.pendingDates.length,
            hasUnsavedChanges: controller.hasUnsavedChanges,
            onDiscard: controller.discard,
            onSave: onSave,
          ),
      ],
    );
  }
}
