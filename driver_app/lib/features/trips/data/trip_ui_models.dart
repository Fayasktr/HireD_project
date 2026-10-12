/// Plain UI models for Trip Management Phase 1. Not domain entities.
library;

/// Driver-facing trip status used to switch card and details layouts.
enum TripUiStatus {
  assigned,
  assignedStartLocked,
  ongoing,
  ongoingExpensesLogged,
  closePending,
  closed,
}

/// Coordinates for map preview and Open in Maps.
class TripLatLng {
  const TripLatLng({required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;
}

/// Customer / on-site contact shown on trip details.
class TripContactUi {
  const TripContactUi({
    required this.name,
    required this.phone,
    required this.companyLabel,
  });

  final String name;
  final String phone;
  final String companyLabel;

  String get initials {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }
}

/// One expense line shown after logging (Phase 1 local list).
class TripExpenseUi {
  const TripExpenseUi({
    required this.id,
    required this.type,
    required this.amount,
    this.note,
  });

  final String id;
  final String type;
  final double amount;
  final String? note;
}

/// Mutable Phase-1 trip row for list + details.
class TripUiModel {
  TripUiModel({
    required this.id,
    required this.code,
    required this.status,
    required this.scheduledLabel,
    required this.isToday,
    required this.pickupLabel,
    required this.pickupAddress,
    required this.dropLabel,
    required this.dropAddress,
    required this.company,
    required this.vehicleNeeded,
    required this.distanceKm,
    required this.etaMinutes,
    required this.pickupCoord,
    required this.dropCoord,
    required this.contact,
    this.notes,
    this.startedAtLabel,
    this.expensesTotal = 0,
    this.expenses = const [],
    this.hadNoExpenses = false,
    this.routeShortLabel,
  });

  final String id;
  final String code;
  TripUiStatus status;
  final String scheduledLabel;
  final bool isToday;
  final String pickupLabel;
  final String pickupAddress;
  final String dropLabel;
  final String dropAddress;
  final String company;
  final String vehicleNeeded;
  final double distanceKm;
  final int etaMinutes;
  final TripLatLng pickupCoord;
  final TripLatLng dropCoord;
  final TripContactUi contact;
  final String? notes;
  String? startedAtLabel;
  double expensesTotal;
  List<TripExpenseUi> expenses;
  bool hadNoExpenses;
  final String? routeShortLabel;

  bool get canStart =>
      status == TripUiStatus.assigned ||
      status == TripUiStatus.assignedStartLocked;

  bool get isStartLocked => status == TripUiStatus.assignedStartLocked;

  bool get isOngoing =>
      status == TripUiStatus.ongoing ||
      status == TripUiStatus.ongoingExpensesLogged ||
      status == TripUiStatus.closePending;

  bool get canCloseTrip =>
      status == TripUiStatus.ongoingExpensesLogged ||
      (status == TripUiStatus.ongoing && hadNoExpenses);

  bool get expensesReady =>
      hadNoExpenses || expensesTotal > 0 || expenses.isNotEmpty;

  TripUiModel copy() {
    return TripUiModel(
      id: id,
      code: code,
      status: status,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
      pickupLabel: pickupLabel,
      pickupAddress: pickupAddress,
      dropLabel: dropLabel,
      dropAddress: dropAddress,
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      pickupCoord: pickupCoord,
      dropCoord: dropCoord,
      contact: contact,
      notes: notes,
      startedAtLabel: startedAtLabel,
      expensesTotal: expensesTotal,
      expenses: List<TripExpenseUi>.from(expenses),
      hadNoExpenses: hadNoExpenses,
      routeShortLabel: routeShortLabel,
    );
  }
}
