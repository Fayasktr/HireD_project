import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/models/trip_display_catalog.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';

/// Maps domain [Trip] values to presentation UI models (and back for use cases).
class TripUiMapper {
  const TripUiMapper({this.timeFormatter = const TripTimeFormatter()});

  final TripTimeFormatter timeFormatter;

  static const String _labelFuel = 'Fuel';
  static const String _labelToll = 'Toll';
  static const String _labelParking = 'Parking';
  static const String _labelOther = 'Other';

  /// Builds a UI model from a domain trip + optional display catalog entry.
  TripUiModel fromDomain(
    Trip trip, {
    bool expensesReady = false,
    double expensesTotal = 0,
    List<TripExpenseUi> expenses = const [],
    bool hadNoExpenses = false,
    String? startedAtLabel,
  }) {
    final info = TripDisplayCatalog.infoFor(trip.id);
    final startLocked = info?.startLocked ?? false;
    final uiStatus = toUiStatus(
      trip.status,
      expensesReady: expensesReady || hadNoExpenses || expenses.isNotEmpty,
      startLocked: startLocked,
    );

    return TripUiModel(
      id: trip.id,
      code: trip.code,
      status: uiStatus,
      scheduledLabel: info?.scheduledLabel ?? trip.scheduledAt.toIso8601String(),
      isToday: info?.isToday ?? false,
      pickupLabel: info?.pickupLabel ?? 'PICKUP',
      pickupAddress: info?.pickupAddress ?? _coordLabel(trip.pickup),
      dropLabel: info?.dropLabel ?? 'DROP',
      dropAddress: info?.dropAddress ?? _coordLabel(trip.destination),
      company: info?.company ?? '',
      vehicleNeeded: info?.vehicleNeeded ?? '',
      distanceKm: info?.distanceKm ?? 0,
      etaMinutes: info?.etaMinutes ?? 0,
      pickupCoord: TripLatLng(
        latitude: trip.pickup.latitude,
        longitude: trip.pickup.longitude,
      ),
      dropCoord: TripLatLng(
        latitude: trip.destination.latitude,
        longitude: trip.destination.longitude,
      ),
      contact: TripContactUi(
        name: info?.contactName ?? 'Contact',
        phone: info?.contactPhone ?? TripDisplayCatalog.supportPhone,
        companyLabel: info?.contactCompanyLabel ?? '',
      ),
      notes: info?.notes,
      startedAtLabel: startedAtLabel ??
          (trip.startedAt == null
              ? null
              : formatStartedLabel(
                  trip.startedAt,
                  DateTime.now().timeZoneOffset,
                )),
      expensesTotal: expensesTotal,
      expenses: List<TripExpenseUi>.from(expenses),
      hadNoExpenses: hadNoExpenses,
      routeShortLabel: info?.routeShortLabel,
    );
  }

  Trip toDomain(TripUiModel ui, {required String driverId}) {
    return Trip(
      id: ui.id,
      code: ui.code,
      driverId: driverId,
      status: toDomainStatus(ui.status),
      scheduledAt: DateTime.now().toUtc(),
      pickup: TripLocation(
        latitude: ui.pickupCoord.latitude,
        longitude: ui.pickupCoord.longitude,
      ),
      destination: TripLocation(
        latitude: ui.dropCoord.latitude,
        longitude: ui.dropCoord.longitude,
      ),
      startedAt: null,
      completedAt: null,
      walletCreditAmount: null,
    );
  }

  TripStatus toDomainStatus(TripUiStatus status) {
    return switch (status) {
      TripUiStatus.assigned || TripUiStatus.assignedStartLocked =>
        TripStatus.assigned,
      TripUiStatus.ongoing ||
      TripUiStatus.ongoingExpensesLogged ||
      TripUiStatus.closePending =>
        TripStatus.ongoing,
      TripUiStatus.closed => TripStatus.closed,
    };
  }

  TripUiStatus toUiStatus(
    TripStatus status, {
    bool expensesReady = false,
    bool startLocked = false,
  }) {
    return switch (status) {
      TripStatus.assigned =>
        startLocked ? TripUiStatus.assignedStartLocked : TripUiStatus.assigned,
      TripStatus.ongoing =>
        expensesReady
            ? TripUiStatus.ongoingExpensesLogged
            : TripUiStatus.ongoing,
      TripStatus.closed => TripUiStatus.closed,
    };
  }

  String formatStartedLabel(DateTime? startedAt, Duration offset) {
    if (startedAt == null) return '';
    return timeFormatter.formatForDisplay(
      startedAt,
      deviceTimeZoneOffset: offset,
    );
  }

  /// Maps expense UI type labels to domain [ExpenseType].
  ExpenseType? expenseTypeFromLabel(String label) {
    switch (label) {
      case _labelFuel:
        return ExpenseType.fuel;
      case _labelToll:
        return ExpenseType.toll;
      case _labelParking:
        return ExpenseType.parking;
      case _labelOther:
        return ExpenseType.food;
      default:
        return null;
    }
  }

  String _coordLabel(TripLocation location) {
    return '${location.latitude.toStringAsFixed(4)}, '
        '${location.longitude.toStringAsFixed(4)}';
  }
}
