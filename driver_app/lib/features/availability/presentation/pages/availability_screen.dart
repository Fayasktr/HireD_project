import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/features/availability/di/availability_injector.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_calendar.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_header.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_legend.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_prompt_dialog.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_status_views.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_tomorrow_banner.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Availability tab. Read-only calendar + tomorrow check-in CTA.
class AvailabilityScreen extends StatefulWidget {
  const AvailabilityScreen({super.key, this.controller, this.actionStore});

  final AvailabilityController? controller;
  final AvailabilityActionStore? actionStore;

  @override
  State<AvailabilityScreen> createState() => _AvailabilityScreenState();
}

class _AvailabilityScreenState extends State<AvailabilityScreen> {
  late final AvailabilityController _controller;
  late final AvailabilityActionStore _actionStore;
  late final bool _ownsController;
  int _seenRevision = 0;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _actionStore = widget.actionStore ?? AvailabilityInjector.actionStore();
    _controller = widget.controller ?? AvailabilityInjector.controller();
    _controller.addListener(_onChanged);
    _actionStore.addListener(_onActionStoreChanged);
    _seenRevision = _actionStore.calendarRevision;
    _loadInitial();
  }

  @override
  void dispose() {
    _controller.removeListener(_onChanged);
    _actionStore.removeListener(_onActionStoreChanged);
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  void _onChanged() {
    // Body rebuilds via ListenableBuilder — only snackbar side-effects here.
  }

  void _onActionStoreChanged() {
    if (!mounted) return;
    if (_actionStore.calendarRevision == _seenRevision) return;
    _seenRevision = _actionStore.calendarRevision;
    _controller.refresh();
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

  Future<void> _onYes() async {
    final ok = await _controller.confirmYes();
    if (!mounted) return;
    if (ok) {
      AppSnackBar.success(context, AvailabilityStrings.availabilityConfirmed);
    } else {
      _showLoadErrorIfAny();
    }
  }

  Future<void> _onNo() async {
    final tomorrow = _controller.tomorrow;
    if (tomorrow == null) return;

    final result = await AvailabilityPromptDialog.show(
      context,
      tomorrow: tomorrow,
      startWithLeaveReason: true,
    );
    if (!mounted || result == null) return;
    if (result.decision != AvailabilityPromptDecision.leave) return;

    final ok = await _controller.submitLeave(reason: result.reason);
    if (!mounted) return;
    if (ok) {
      AppSnackBar.success(context, AvailabilityStrings.leaveSubmitted);
    } else {
      _showLoadErrorIfAny();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        bottom: false,
        child: ListenableBuilder(
          listenable: _controller,
          builder: (context, _) {
            return switch (_controller.status) {
              AvailabilityLoadStatus.loading =>
                const AvailabilityLoadingView(),
              AvailabilityLoadStatus.ready => _AvailabilityContent(
                  controller: _controller,
                  onRefresh: _onRefresh,
                  onYes: _onYes,
                  onNo: _onNo,
                ),
            };
          },
        ),
      ),
    );
  }
}

class _AvailabilityContent extends StatelessWidget {
  const _AvailabilityContent({
    required this.controller,
    required this.onRefresh,
    required this.onYes,
    required this.onNo,
  });

  final AvailabilityController controller;
  final Future<void> Function() onRefresh;
  final VoidCallback onYes;
  final VoidCallback onNo;

  @override
  Widget build(BuildContext context) {
    return AppRefreshView(
      onRefresh: onRefresh,
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const AvailabilityHeader(),
          const SizedBox(height: AppDimensions.space16),
          AvailabilityTomorrowBanner(
            tomorrow: controller.tomorrow,
            isSubmitting: controller.isSubmitting,
            onYes: onYes,
            onNo: onNo,
          ),
          const SizedBox(height: AppDimensions.space16),
          AvailabilityCalendar(
            monthLabel: controller.monthLabel,
            cells: controller.monthCells,
            onPreviousMonth: controller.showPreviousMonth,
            onNextMonth: controller.showNextMonth,
          ),
          const SizedBox(height: AppDimensions.space12),
          const AvailabilityLegend(),
        ],
      ),
    );
  }
}
