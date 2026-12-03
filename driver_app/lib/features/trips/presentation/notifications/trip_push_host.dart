import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:driver_app/core/navigation/app_navigator.dart';
import 'package:driver_app/core/notifications/push_notification_service.dart';
import 'package:driver_app/core/sync/evidence_upload_queue_processor.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_edit_notification_router.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_push_event_store.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Wires trip-edit FCM + evidence queue flush after the authenticated shell is ready.
class TripPushHost extends StatefulWidget {
  const TripPushHost({
    super.key,
    required this.child,
    this.pushService,
    this.eventStore,
    this.queueProcessor,
    this.connectivity,
  });

  final Widget child;
  final PushNotificationService? pushService;
  final TripPushEventStore? eventStore;
  final EvidenceUploadQueueProcessor? queueProcessor;
  final Connectivity? connectivity;

  @override
  State<TripPushHost> createState() => _TripPushHostState();
}

class _TripPushHostState extends State<TripPushHost>
    with WidgetsBindingObserver {
  late final PushNotificationService _push;
  late final TripPushEventStore _events;
  late final EvidenceUploadQueueProcessor _queue;
  late final Connectivity _connectivity;
  VoidCallback? _unsubscribePush;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _push = widget.pushService ?? PushNotificationService.instance;
    _events = widget.eventStore ?? TripsInjector.tripPushEventStore();
    _queue =
        widget.queueProcessor ??
        EvidenceUploadQueueProcessor(remote: TripsInjector.remoteDataSource());
    _connectivity = widget.connectivity ?? Connectivity();
    _unsubscribePush = _push.addDataHandler(_onPushData);
    _connectivitySub = _connectivity.onConnectivityChanged.listen((_) {
      unawaited(_queue.flush());
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_queue.flush());
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _unsubscribePush?.call();
    unawaited(_connectivitySub?.cancel() ?? Future<void>.value());
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_queue.flush());
    }
  }

  Future<void> _onPushData(Map<String, dynamic> data) async {
    // every push mirrors a notification row — badge/list re-fetch
    _events.notePushReceived();

    final kind = TripEditNotificationRouter.classify(data);
    if (kind == TripEditNotificationKind.unknown) return;

    final tripId = data['tripId']?.toString() ?? '';
    if (tripId.isEmpty) return;

    final tripCode = data['tripCode']?.toString();
    final rawMessage = data['driverMessage']?.toString().trim();
    final changedFields = data['changedFields']?.toString();
    final codeLabel = (tripCode != null && tripCode.isNotEmpty)
        ? tripCode
        : 'this trip';

    switch (kind) {
      case TripEditNotificationKind.prestartEdited:
      case TripEditNotificationKind.activeEdited:
        final message = (rawMessage != null && rawMessage.isNotEmpty)
            ? rawMessage
            : TripsStrings.tripEditedBanner(codeLabel, changedFields);
        _events.applyEdit(tripId: tripId, tripCode: tripCode, message: message);
        _showSnack(message);
      case TripEditNotificationKind.reassigned:
        final message = TripsStrings.tripReassignedBanner(codeLabel);
        _events.applyReassigned(
          tripId: tripId,
          tripCode: tripCode,
          message: message,
        );
        _showSnack(message);
      case TripEditNotificationKind.unknown:
        break;
    }
  }

  void _showSnack(String message) {
    final ctx = appNavigatorKey.currentContext;
    if (ctx == null) return;
    AppSnackBar.info(ctx, message);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
