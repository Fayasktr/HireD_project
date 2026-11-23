// ignore_for_file: prefer_initializing_formals

import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_notification_router.dart';
import 'package:flutter/foundation.dart';

typedef AvailabilityPromptShower = Future<void> Function(
  TomorrowAvailability tomorrow,
);

/// Deduplicates daily availability prompts across FCM, resume, and tab CTA.
class AvailabilityPromptCoordinator {
  AvailabilityPromptCoordinator({
    required GetAvailabilityUseCase getAvailability,
    required AvailabilityPromptShower showPrompt,
    required VoidCallback onCalendarShouldRefresh,
    AvailabilityActionStore? actionStore,
  })  : _getAvailability = getAvailability,
        _showPrompt = showPrompt,
        _onCalendarShouldRefresh = onCalendarShouldRefresh,
        _actionStore = actionStore;

  final GetAvailabilityUseCase _getAvailability;
  final AvailabilityPromptShower _showPrompt;
  final VoidCallback _onCalendarShouldRefresh;
  final AvailabilityActionStore? _actionStore;

  bool _promptVisible = false;
  bool _disposed = false;

  Future<void> considerShowingPrompt() async {
    if (_disposed || _promptVisible) return;

    final result = await _getAvailability();
    if (_disposed || _promptVisible) return;

    final snapshot = result.fold((_) => null, (value) => value);
    final tomorrow = snapshot?.tomorrow;
    if (tomorrow == null) return;

    _actionStore?.syncFromTomorrow(tomorrow);

    if (tomorrow.status != TomorrowAvailabilityStatus.notMarked) return;
    if (_actionStore?.isAutoPromptSnoozed(tomorrow.forDate) ?? false) {
      return;
    }

    _promptVisible = true;
    try {
      await _showPrompt(tomorrow);
    } finally {
      _promptVisible = false;
    }
  }

  Future<void> handleNotificationType(
    String? type, {
    Map<String, dynamic> data = const {},
  }) async {
    final kind = AvailabilityNotificationRouter.classify({
      ...data,
      'type': ?type,
    });

    switch (kind) {
      case AvailabilityNotificationKind.dailyPrompt:
        await considerShowingPrompt();
      case AvailabilityNotificationKind.leaveApproved:
      case AvailabilityNotificationKind.leaveRejected:
        _onCalendarShouldRefresh();
      case AvailabilityNotificationKind.unknown:
        break;
    }
  }

  void dispose() {
    _disposed = true;
  }
}
