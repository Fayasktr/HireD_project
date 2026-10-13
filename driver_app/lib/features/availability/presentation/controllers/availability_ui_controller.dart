import 'package:driver_app/features/availability/presentation/availability_day.dart';
import 'package:driver_app/features/availability/presentation/availability_dummy_data.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/foundation.dart';

/// Which full-screen body the Availability tab is showing.
enum AvailabilityScreenStatus { loading, ready, error }

/// Local UI state for the Phase 1 Availability walkthrough.
///
/// Holds the visible month and the date selection. Scheduling rules and
/// backend calls are left for a later phase.
class AvailabilityUiController extends ChangeNotifier {
  AvailabilityUiController() {
    // PHASE1-DUMMY
    _visibleMonth = _dateOnly(AvailabilityDummyData.visibleMonth);
    // PHASE1-DUMMY
    _today = _dateOnly(AvailabilityDummyData.today);
    // PHASE1-DUMMY
    _tripDates = _dateSet(AvailabilityDummyData.tripDates);
    // PHASE1-DUMMY
    _savedDates = _dateSet(AvailabilityDummyData.savedDates);
    // PHASE1-DUMMY
    _selectedDates = _dateSet(AvailabilityDummyData.selectedDates);
    // Dates that still paint as "already unavailable". Cleared on unselect so a
    // later re-select uses the pending "Selected" style until Save.
    _anchoredUnavailable = {..._savedDates};
  }

  late DateTime _visibleMonth;
  late DateTime _today;
  late Set<DateTime> _tripDates;
  late Set<DateTime> _savedDates;
  late Set<DateTime> _selectedDates;
  late Set<DateTime> _anchoredUnavailable;

  AvailabilityScreenStatus _status = AvailabilityScreenStatus.ready;

  AvailabilityScreenStatus get status => _status;

  String get monthLabel => AvailabilityStrings.monthYear(_visibleMonth);

  String get errorMessage => AvailabilityStrings.loadError;

  bool get hasUnsavedChanges => !_sameDates(_selectedDates, _savedDates);

  /// Full draft of unavailable dates (saved marks kept unless the driver removes them).
  List<DateTime> get selectedDates {
    final dates = _selectedDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  /// Newly chosen dates (not still anchored as saved). Shown as chips.
  List<DateTime> get pendingDates {
    final dates = _selectedDates.difference(_anchoredUnavailable).toList()
      ..sort();
    return List.unmodifiable(dates);
  }

  /// In-month days for [_visibleMonth], with leading blanks for a Monday week.
  List<AvailabilityDay?> get monthCells {
    final year = _visibleMonth.year;
    final month = _visibleMonth.month;
    final leadingBlanks = DateTime(year, month, 1).weekday - DateTime.monday;
    final daysInMonth = DateTime(year, month + 1, 0).day;

    return [
      for (var index = 0; index < leadingBlanks; index++) null,
      for (var day = 1; day <= daysInMonth; day++)
        _viewFor(DateTime(year, month, day)),
    ];
  }

  void showPreviousMonth() {
    _log('previous month tapped');
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month - 1);
    notifyListeners();
  }

  void showNextMonth() {
    _log('next month tapped');
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month + 1);
    notifyListeners();
  }

  void toggleDay(DateTime date) {
    final day = _dateOnly(date);

    if (!_isFromTomorrow(day)) {
      _log('past or today tapped ${_stamp(day)}');
      return;
    }

    if (_selectedDates.contains(day)) {
      _log('day tapped ${_stamp(day)}');
      _unselect(day);
      notifyListeners();
      return;
    }

    if (_tripDates.contains(day)) {
      _log('trip day tapped ${_stamp(day)}');
      return;
    }

    _log('day tapped ${_stamp(day)}');
    _selectedDates.add(day);
    notifyListeners();
  }

  void removeDate(DateTime date) {
    final day = _dateOnly(date);
    _log('remove date tapped ${_stamp(day)}');
    _unselect(day);
    notifyListeners();
  }

  void discard() {
    _log('discard tapped');
    _selectedDates = {..._savedDates};
    _anchoredUnavailable = {..._savedDates};
    notifyListeners();
  }

  void save() {
    _log('save changes tapped');
    _savedDates = {..._selectedDates};
    _anchoredUnavailable = {..._selectedDates};
    notifyListeners();
  }

  void retry() {
    _log('retry tapped');
    _status = AvailabilityScreenStatus.ready;
    notifyListeners();
  }

  void _unselect(DateTime day) {
    _selectedDates.remove(day);
    // Drop the saved look so a later tap uses the Selected style.
    _anchoredUnavailable.remove(day);
  }

  AvailabilityDay _viewFor(DateTime date) {
    final isSelected = _selectedDates.contains(date);
    final isAnchored = _anchoredUnavailable.contains(date);

    return AvailabilityDay(
      date: date,
      isToday: date == _today,
      isPastOrToday: !_isFromTomorrow(date),
      isSavedUnavailable: isSelected && isAnchored,
      isPendingUnavailable: isSelected && !isAnchored,
      isTripAssigned: _tripDates.contains(date),
    );
  }

  /// Unavailable marks start tomorrow; today and earlier stay blocked.
  bool _isFromTomorrow(DateTime date) => date.isAfter(_today);

  Set<DateTime> _dateSet(List<DateTime> dates) => dates.map(_dateOnly).toSet();

  DateTime _dateOnly(DateTime value) =>
      DateTime(value.year, value.month, value.day);

  bool _sameDates(Set<DateTime> left, Set<DateTime> right) {
    if (left.length != right.length) return false;
    return left.containsAll(right);
  }

  String _stamp(DateTime date) {
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }

  void _log(String action) {
    debugPrint('Availability: $action');
  }
}
