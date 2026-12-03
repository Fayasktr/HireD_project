// ignore_for_file: prefer_initializing_formals

import 'package:driver_app/features/availability/data/cache/availability_duty_cache.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/availability_day.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:flutter/foundation.dart';

/// Screen status for the Availability tab.
enum AvailabilityLoadStatus { loading, ready }

/// Read-only calendar + tomorrow confirm/leave actions.
class AvailabilityController extends ChangeNotifier {
  AvailabilityController({
    required GetAvailabilityUseCase getAvailability,
    required ConfirmAvailabilityUseCase confirmAvailability,
    required SubmitLeaveRequestUseCase submitLeaveRequest,
    required DateTime Function() now,
    AvailabilityActionStore? actionStore,
  })  : _getAvailability = getAvailability,
        _confirmAvailability = confirmAvailability,
        _submitLeaveRequest = submitLeaveRequest,
        _now = now,
        _actionStore = actionStore;

  final GetAvailabilityUseCase _getAvailability;
  final ConfirmAvailabilityUseCase _confirmAvailability;
  final SubmitLeaveRequestUseCase _submitLeaveRequest;
  final DateTime Function() _now;
  final AvailabilityActionStore? _actionStore;

  AvailabilityLoadStatus _status = AvailabilityLoadStatus.ready;
  String? _errorMessage;
  bool _isSubmitting = false;

  DateTime _visibleMonth = AvailabilityCalendarStatus.dateOnly(DateTime.now());
  Set<DateTime> _tripDates = {};
  Set<DateTime> _unavailableDates = {};
  Set<DateTime> _pendingLeaveDates = {};
  Set<DateTime> _rejectedLeaveDates = {};
  TomorrowAvailability? _tomorrow;

  AvailabilityLoadStatus get status => _status;
  String? get errorMessage => _errorMessage;
  bool get isSubmitting => _isSubmitting;
  TomorrowAvailability? get tomorrow => _tomorrow;

  bool get needsTomorrowResponse =>
      _tomorrow?.status == TomorrowAvailabilityStatus.notMarked;

  List<DateTime> get unavailableDates {
    final dates = _unavailableDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  List<DateTime> get pendingLeaveDates {
    final dates = _pendingLeaveDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  List<DateTime> get rejectedLeaveDates {
    final dates = _rejectedLeaveDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  List<DateTime> get tripAssignedDates {
    final dates = _tripDates.toList()..sort();
    return List.unmodifiable(dates);
  }

  String get monthLabel => AvailabilityStrings.monthYear(_visibleMonth);

  List<AvailabilityDay?> get monthCells {
    final year = _visibleMonth.year;
    final month = _visibleMonth.month;
    final leadingBlanks = DateTime(year, month, 1).weekday - DateTime.monday;
    final daysInMonth = DateTime(year, month + 1, 0).day;
    final today = AvailabilityCalendarStatus.dateOnly(_now());

    return [
      for (var index = 0; index < leadingBlanks; index++) null,
      for (var day = 1; day <= daysInMonth; day++)
        _viewFor(DateTime(year, month, day), today),
    ];
  }

  Future<void> load({bool showLoading = true}) async {
    // Stale-while-revalidate from Hive before the network round-trip.
    if (_tripDates.isEmpty &&
        _unavailableDates.isEmpty &&
        _tomorrow == null) {
      final cached = AvailabilityDutyCache.readSnapshot();
      if (cached != null) {
        _applySnapshot(cached);
        _status = AvailabilityLoadStatus.ready;
        notifyListeners();
      }
    }

    if (showLoading &&
        _tripDates.isEmpty &&
        _unavailableDates.isEmpty &&
        _tomorrow == null) {
      _status = AvailabilityLoadStatus.loading;
    }
    _errorMessage = null;
    notifyListeners();

    final result = await _getAvailability();
    result.fold(
      (failure) {
        if (_hasCalendarData) {
          // Keep cached calendar; soft-surface the failure.
          _errorMessage = failure.message;
        } else {
          _applyEmptyCalendar();
          _errorMessage = failure.message;
        }
        _status = AvailabilityLoadStatus.ready;
      },
      (snapshot) {
        _applySnapshot(snapshot);
        _status = AvailabilityLoadStatus.ready;
        _errorMessage = null;
      },
    );
    notifyListeners();
  }

  bool get _hasCalendarData =>
      _tripDates.isNotEmpty ||
      _unavailableDates.isNotEmpty ||
      _pendingLeaveDates.isNotEmpty ||
      _rejectedLeaveDates.isNotEmpty ||
      _tomorrow != null;

  void _applySnapshot(AvailabilityCalendarSnapshot snapshot) {
    final today = AvailabilityCalendarStatus.dateOnly(_now());
    _tripDates = snapshot.tripAssignedDates
        .map(AvailabilityCalendarStatus.dateOnly)
        .toSet();
    _unavailableDates = _upcoming(
      snapshot.availability.unavailableDates,
      today,
    );
    _pendingLeaveDates = _upcoming(
      snapshot.availability.pendingLeaveDates,
      today,
    );
    _rejectedLeaveDates = _upcoming(
      snapshot.availability.rejectedLeaveDates,
      today,
    );
    _tomorrow = snapshot.tomorrow;
    _visibleMonth = DateTime(today.year, today.month);
    _actionStore?.syncFromTomorrow(snapshot.tomorrow);
  }

  Future<void> refresh() => load(showLoading: false);

  void showPreviousMonth() {
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month - 1);
    notifyListeners();
  }

  void showNextMonth() {
    _visibleMonth = DateTime(_visibleMonth.year, _visibleMonth.month + 1);
    notifyListeners();
  }

  Future<bool> confirmYes({DateTime? forDate}) async {
    if (_isSubmitting) return false;
    _isSubmitting = true;
    _errorMessage = null;
    notifyListeners();

    final target = forDate ?? _tomorrow?.forDate;
    final result = await _confirmAvailability(
      forDate: target,
      today: AvailabilityCalendarStatus.dateOnly(_now()),
    );

    var ok = false;
    await result.fold(
      (failure) async {
        _errorMessage = failure.message;
      },
      (_) async {
        ok = true;
        _actionStore?.markAnswered();
        await refresh();
      },
    );

    _isSubmitting = false;
    notifyListeners();
    return ok;
  }

  Future<bool> submitLeave({DateTime? forDate, String? reason}) async {
    if (_isSubmitting) return false;
    _isSubmitting = true;
    _errorMessage = null;
    notifyListeners();

    final target = forDate ?? _tomorrow?.forDate;
    final result = await _submitLeaveRequest(
      forDate: target,
      reason: reason,
      today: AvailabilityCalendarStatus.dateOnly(_now()),
    );

    var ok = false;
    await result.fold(
      (failure) async {
        _errorMessage = failure.message;
      },
      (_) async {
        ok = true;
        _actionStore?.markAnswered();
        await refresh();
      },
    );

    _isSubmitting = false;
    notifyListeners();
    return ok;
  }

  void _applyEmptyCalendar() {
    final today = AvailabilityCalendarStatus.dateOnly(_now());
    _tripDates = {};
    _unavailableDates = {};
    _pendingLeaveDates = {};
    _rejectedLeaveDates = {};
    _tomorrow = null;
    _visibleMonth = DateTime(today.year, today.month);
    _actionStore?.syncFromTomorrow(null);
  }

  AvailabilityDay _viewFor(DateTime date, DateTime today) {
    final day = AvailabilityCalendarStatus.dateOnly(date);
    final kind = AvailabilityCalendarStatus.resolve(
      date: day,
      unavailableDates: _unavailableDates,
      pendingLeaveDates: _pendingLeaveDates,
      rejectedLeaveDates: _rejectedLeaveDates,
      tripAssignedDates: _tripDates,
    );

    return AvailabilityDay(
      date: day,
      isToday: day == today,
      isPast: day.isBefore(today),
      isUnavailable: kind == AvailabilityDayKind.unavailable,
      isLeavePending: kind == AvailabilityDayKind.leavePending,
      isLeaveRejected: kind == AvailabilityDayKind.leaveRejected,
      isTripAssigned: kind == AvailabilityDayKind.tripAssigned,
    );
  }

  Set<DateTime> _upcoming(Iterable<DateTime> dates, DateTime today) {
    return dates
        .map(AvailabilityCalendarStatus.dateOnly)
        .where((day) => !day.isBefore(today))
        .toSet();
  }
}
