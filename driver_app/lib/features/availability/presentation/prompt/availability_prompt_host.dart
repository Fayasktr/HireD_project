import 'package:driver_app/core/navigation/app_navigator.dart';
import 'package:driver_app/core/notifications/push_notification_service.dart';
import 'package:driver_app/features/availability/di/availability_injector.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_prompt_coordinator.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_prompt_dialog.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Wires FCM + app-resume prompts after the authenticated shell is ready.
class AvailabilityPromptHost extends StatefulWidget {
  const AvailabilityPromptHost({
    super.key,
    required this.child,
    this.pushService,
  });

  final Widget child;
  final PushNotificationService? pushService;

  @override
  State<AvailabilityPromptHost> createState() => _AvailabilityPromptHostState();
}

class _AvailabilityPromptHostState extends State<AvailabilityPromptHost>
    with WidgetsBindingObserver {
  late final AvailabilityPromptCoordinator _coordinator;
  late final PushNotificationService _push;
  VoidCallback? _unsubscribePush;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final repo = AvailabilityInjector.repository();
    final actionStore = AvailabilityInjector.actionStore();
    _coordinator = AvailabilityPromptCoordinator(
      getAvailability: GetAvailabilityUseCase(repo),
      showPrompt: _showAndApplyPrompt,
      actionStore: actionStore,
      onCalendarShouldRefresh: actionStore.requestCalendarRefresh,
    );
    _push = widget.pushService ?? PushNotificationService.instance;
    _unsubscribePush = _push.addDataHandler(_onPushData);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _coordinator.considerShowingPrompt();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _unsubscribePush?.call();
    _coordinator.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _coordinator.considerShowingPrompt();
    }
  }

  Future<void> _onPushData(Map<String, dynamic> data) async {
    await _coordinator.handleNotificationType(
      data['type']?.toString(),
      data: data,
    );
  }

  Future<void> _showAndApplyPrompt(TomorrowAvailability tomorrow) async {
    final navContext = appNavigatorKey.currentContext;
    if (navContext == null) return;

    final actionStore = AvailabilityInjector.actionStore();
    final result = await AvailabilityPromptDialog.show(
      navContext,
      tomorrow: tomorrow,
      barrierDismissible: true,
    );

    // Closed without answering — snooze auto dialog; keep tab badge/CTA.
    if (result == null) {
      actionStore.snoozeAutoPrompt(tomorrow.forDate);
      return;
    }

    final repo = AvailabilityInjector.repository();
    if (result.decision == AvailabilityPromptDecision.available) {
      final outcome = await ConfirmAvailabilityUseCase(repo)(
        forDate: tomorrow.forDate,
      );
      outcome.fold(
        (_) {},
        (_) {
          actionStore.markAnswered();
          final ctx = appNavigatorKey.currentContext;
          if (ctx != null) {
            AppSnackBar.success(ctx, AvailabilityStrings.availabilityConfirmed);
          }
        },
      );
      return;
    }

    final outcome = await SubmitLeaveRequestUseCase(repo)(
      forDate: tomorrow.forDate,
      reason: result.reason,
    );
    outcome.fold(
      (_) {},
      (_) {
        actionStore.markAnswered();
        final ctx = appNavigatorKey.currentContext;
        if (ctx != null) {
          AppSnackBar.success(ctx, AvailabilityStrings.leaveSubmitted);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
