// ignore_for_file: prefer_initializing_formals

import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/availability_day.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/foundation.dart';

/// Screen status for the Availability tab.
enum AvailabilityLoadStatus { loading, ready }

/// Presentation state for availability: load, draft, save, discard.
class AvailabilityController extends ChangeNotifier {
  AvailabilityController({
    required GetAvailabilityUseCase getAvailability,
    required SaveAvailabilityUseCase saveAvailability,
    required DateTime Function() now,
    this.policy = const AvailabilitySelectionPolicy(),
  })  : _getAvailability = getAvailability,
        _saveAvailability = saveAvailability,
        _now = now;

  final GetAvailabilityUseCase _getAvailability;
  final SaveAvailabilityUseCase _saveAvailability;
  final DateTime Function() _now;
  final AvailabilitySelectionPolicy policy;

  AvailabilityLoadStatus _status = AvailabilityLoadStatus.ready;
  String? _errorMessage;
  bool _isSaving = false;

  DateTime _visibleMonth = AvailabilitySelectionPolicy.dateOnly(DateTime.now());
  Set<DateTime> _tripDates = {};
  Set<DateTime> _savedDates = {};
  Set<DateTime> _selectedDates = {};
  Set<DateTime> _anchoredUnavailable = {};

  AvailabilityLoadStatus get status => _status;

  String? get errorMessage => _errorMessage;

  bool get hasUnsavedChanges => !_sameDates(_selectedDates, _savedDates);

  bool get isSaving => _isSaving;

  List<DateTime> get selectedDates {
    final dates = _selectedDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  List<DateTime> get pendingDates {
    final dates = _selectedDates.difference(_anchoredUnavailable).toList()
      ..sort();
    return List.unmodifiable(dates);
  }

  String get monthLabel => AvailabilityStrings.monthYear(_visibleMonth);

  List<AvailabilityDay?> get monthCells {
    final year = _visibleMonth.year;
    final month = _visibleMonth.month;
    final leadingBlanks = DateTime(year, month, 1).weekday - DateTime.monday;
    final daysInMonth = DateTime(year, month + 1, 0).day;
    final today = AvailabilitySelectionPolicy.dateOnly(_now());

    return [
      for (var index = 0; index < leadingBlanks; index++) null,
      for (var day = 1; day <= daysInMonth; day++)
        _viewFor(DateTime(year, month, day), today),
    ];
  }

  /// Loads availability from the API.
  ///
  /// When [showLoading] is true (initial open), the screen shows a spinner.
  /// Pull-to-refresh should call [refresh] so the calendar stays visible.
  /// On failure the calendar is cleared (no marked days) and stays usable;
  /// [errorMessage] is set for the UI to surface (e.g. snackbar).
  Future<void> load({bool showLoading = true}) async {
    if (showLoading) {
      _status = AvailabilityLoadStatus.loading;
    }
    _errorMessage = null;
    notifyListeners();

    final result = await _getAvailability();
    result.fold(
      (failure) {
        _applyEmptyCalendar();
        _status = AvailabilityLoadStatus.ready;
        _errorMessage = failure.message;
      },
      (snapshot) {
        final today = AvailabilitySelectionPolicy.dateOnly(_now());
        _tripDates = snapshot.tripAssignedDates
            .map(AvailabilitySelectionPolicy.dateOnly)
            .toSet();
        // Drop past unavailable days; keep today and future only.
        _savedDates = _upcomingUnavailable(
          snapshot.availability.unavailableDates,
          today,
        );
        _selectedDates = {..._savedDates};
        _anchoredUnavailable = {..._savedDates};
        _visibleMonth = DateTime(today.year, today.month);
        _status = AvailabilityLoadStatus.ready;
        _errorMessage = null;
      },
    );
    notifyListeners();
  }

  /// Reloads without replacing the calendar with a full-screen loader.
  Future<void> refresh() => load(showLoading: false);

  void showPreviousMonth() {
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month - 1);
    notifyListeners();
  }

  void showNextMonth() {
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month + 1);
    notifyListeners();
  }

  void toggleDay(DateTime date) {
    final today = AvailabilitySelectionPolicy.dateOnly(_now());
    final before = {..._selectedDates};
    final next = policy.toggleDate(
      date: date,
      today: today,
      tripAssignedDates: _tripDates,
      currentSelection: _selectedDates,
    );

    final day = AvailabilitySelectionPolicy.dateOnly(date);
    if (before.contains(day) && !next.contains(day)) {
      _anchoredUnavailable.remove(day);
    }

    _selectedDates = next;
    notifyListeners();
  }

  void removeDate(DateTime date) {
    final day = AvailabilitySelectionPolicy.dateOnly(date);
    _selectedDates.remove(day);
    _anchoredUnavailable.remove(day);
    notifyListeners();
  }

  void discard() {
    _selectedDates = {..._savedDates};
    _anchoredUnavailable = {..._savedDates};
    _errorMessage = null;
    notifyListeners();
  }

  /// Sends the full draft unavailable list (`PUT` replace). UI state updates
  /// only after the API succeeds.
  Future<void> save() async {
    if (_isSaving) return;

    _isSaving = true;
    _errorMessage = null;
    notifyListeners();

    final today = AvailabilitySelectionPolicy.dateOnly(_now());
    // API rejects today/past/trip days — only send markable dates.
    final payload = [
      for (final date in selectedDates)
        if (policy.canMarkUnavailable(
          date: date,
          today: today,
          tripAssignedDates: _tripDates,
        ))
          date,
    ];

    final result = await _saveAvailability(
      unavailableDates: payload,
      today: today,
      tripAssignedDates: _tripDates,
    );

    result.fold(
      (failure) {
        // Keep the draft selection; do not touch saved/anchored state.
        _errorMessage = failure.message;
      },
      (saved) {
        final today = AvailabilitySelectionPolicy.dateOnly(_now());
        _savedDates = _upcomingUnavailable(saved.unavailableDates, today);
        _selectedDates = {..._savedDates};
        _anchoredUnavailable = {..._savedDates};
        _errorMessage = null;
      },
    );

    _isSaving = false;
    notifyListeners();
  }

  void _applyEmptyCalendar() {
    final today = AvailabilitySelectionPolicy.dateOnly(_now());
    _tripDates = {};
    _savedDates = {};
    _selectedDates = {};
    _anchoredUnavailable = {};
    _visibleMonth = DateTime(today.year, today.month);
  }

  AvailabilityDay _viewFor(DateTime date, DateTime today) {
    final day = AvailabilitySelectionPolicy.dateOnly(date);
    final isSelected = _selectedDates.contains(day);
    final isAnchored = _anchoredUnavailable.contains(day);

    return AvailabilityDay(
      date: day,
      isToday: day == today,
      isPastOrToday: !day.isAfter(today),
      isSavedUnavailable: isSelected && isAnchored,
      isPendingUnavailable: isSelected && !isAnchored,
      isTripAssigned: _tripDates.contains(day),
    );
  }

  /// Keeps unavailable days that are today or in the future.
  Set<DateTime> _upcomingUnavailable(
    Iterable<DateTime> dates,
    DateTime today,
  ) {
    return dates
        .map(AvailabilitySelectionPolicy.dateOnly)
        .where((day) => !day.isBefore(today))
        .toSet();
  }

  bool _sameDates(Set<DateTime> left, Set<DateTime> right) {
    if (left.length != right.length) return false;
    return left.containsAll(right);
  }
}
