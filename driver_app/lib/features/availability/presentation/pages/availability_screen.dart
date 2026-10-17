import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/features/availability/di/availability_injector.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_calendar.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_footer.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_header.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_legend.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_marked_section.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_status_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Availability tab. Loads via [AvailabilityController] and forwards taps.
class AvailabilityScreen extends StatefulWidget {
  const AvailabilityScreen({super.key, this.controller});

  final AvailabilityController? controller;

  @override
  State<AvailabilityScreen> createState() => _AvailabilityScreenState();
}

class _AvailabilityScreenState extends State<AvailabilityScreen> {
  late final AvailabilityController _controller;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller = widget.controller ?? AvailabilityInjector.controller();
    _controller.addListener(_onChanged);
    _loadInitial();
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

  Future<void> _loadInitial() async {
    await _controller.load();
    _showLoadErrorIfAny();
  }

  Future<void> _onRefresh() async {
    await _controller.refresh();
    _showLoadErrorIfAny();
  }

  void _showLoadErrorIfAny() {
    if (!mounted) return;
    final message = _controller.errorMessage;
    if (message == null || message.isEmpty) return;
    AppSnackBar.error(context, message);
  }

  Future<void> _save() async {
    await _controller.save();
    if (!mounted) return;
    if (_controller.hasUnsavedChanges) {
      final message = _controller.errorMessage;
      if (message != null && message.isNotEmpty) {
        AppSnackBar.error(context, message);
      }
      return;
    }
    AppSnackBar.success(context, AvailabilityStrings.changesSaved);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        bottom: false,
        child: switch (_controller.status) {
          AvailabilityLoadStatus.loading => const AvailabilityLoadingView(),
          AvailabilityLoadStatus.ready => _AvailabilityContent(
              controller: _controller,
              onSave: _save,
              onRefresh: _onRefresh,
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
    required this.onRefresh,
  });

  final AvailabilityController controller;
  final VoidCallback onSave;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: AppRefreshView(
            onRefresh: onRefresh,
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
