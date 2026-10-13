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
  }

  late DateTime _visibleMonth;
  late DateTime _today;
  late Set<DateTime> _tripDates;
  late Set<DateTime> _savedDates;
  late Set<DateTime> _selectedDates;

  AvailabilityScreenStatus _status = AvailabilityScreenStatus.ready;

  AvailabilityScreenStatus get status => _status;

  String get monthLabel => AvailabilityStrings.monthYear(_visibleMonth);

  String get errorMessage => AvailabilityStrings.loadError;

  bool get hasUnsavedChanges => !_sameDates(_selectedDates, _savedDates);

  List<DateTime> get selectedDates {
    final dates = _selectedDates.toList()..sort();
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
    final kind = _tripDates.contains(day) ? 'trip day' : 'day';
    _log('$kind tapped ${_stamp(day)}');
    if (_selectedDates.contains(day)) {
      _selectedDates.remove(day);
    } else {
      _selectedDates.add(day);
    }
    notifyListeners();
  }

  void removeDate(DateTime date) {
    final day = _dateOnly(date);
    _log('remove date tapped ${_stamp(day)}');
    _selectedDates.remove(day);
    notifyListeners();
  }

  void discard() {
    _log('discard tapped');
    _selectedDates = {..._savedDates};
    notifyListeners();
  }

  void save() {
    _log('save changes tapped');
    _savedDates = {..._selectedDates};
    notifyListeners();
  }

  void retry() {
    _log('retry tapped');
    _status = AvailabilityScreenStatus.ready;
    notifyListeners();
  }

  AvailabilityDay _viewFor(DateTime date) {
    return AvailabilityDay(
      date: date,
      isToday: date == _today,
      isUnavailable: _selectedDates.contains(date),
      isTripAssigned: _tripDates.contains(date),
    );
  }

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
