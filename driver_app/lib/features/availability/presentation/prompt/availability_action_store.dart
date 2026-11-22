import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:flutter/foundation.dart';

/// Shared tomorrow check-in flag for the Availability tab badge and refresh.
class AvailabilityActionStore extends ChangeNotifier {
  bool _needsAction = false;
  String? _snoozedForDateIso;
  int _calendarRevision = 0;

  bool get needsAction => _needsAction;

  /// Bumped when an external prompt answer should refresh the calendar tab.
  int get calendarRevision => _calendarRevision;

  void syncFromTomorrow(TomorrowAvailability? tomorrow) {
    final next = tomorrow?.status == TomorrowAvailabilityStatus.notMarked;
    if (_needsAction == next) return;
    _needsAction = next;
    notifyListeners();
  }

  /// Suppresses auto dialogs for [forDate] this session; badge stays until answered.
  void snoozeAutoPrompt(DateTime forDate) {
    _snoozedForDateIso = AvailabilityDto.toIsoDate(forDate);
  }

  bool isAutoPromptSnoozed(DateTime forDate) {
    return _snoozedForDateIso == AvailabilityDto.toIsoDate(forDate);
  }

  void markAnswered() {
    _needsAction = false;
    _snoozedForDateIso = null;
    _calendarRevision++;
    notifyListeners();
  }

  /// Refresh calendar listeners without clearing the action badge.
  void requestCalendarRefresh() {
    _calendarRevision++;
    notifyListeners();
  }

  @visibleForTesting
  void reset() {
    _needsAction = false;
    _snoozedForDateIso = null;
    _calendarRevision = 0;
  }
}
