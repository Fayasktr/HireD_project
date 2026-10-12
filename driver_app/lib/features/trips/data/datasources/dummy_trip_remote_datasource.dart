import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/exceptions/trip_remote_exceptions.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// In-memory trip API for Phase 3 (no real backend yet).
class DummyTripRemoteDataSource implements TripRemoteDataSource {
  DummyTripRemoteDataSource({
    List<Trip>? seedTrips,
    this.validOtp = '123456',
    this.walletCreditOnClose = 855,
    this.simulateNetworkFailure = false,
  }) : _trips = List<Trip>.from(seedTrips ?? _defaultSeed());

  static const String defaultDriverId = 'driver-1';

  final String validOtp;
  final double walletCreditOnClose;
  bool simulateNetworkFailure;

  final List<Trip> _trips;
  final Map<String, String> _selfiesByTripId = {};

  List<Trip> get trips => List.unmodifiable(_trips);

  static List<Trip> _defaultSeed() {
    const pickupMarine = TripLocation(latitude: 9.9772, longitude: 76.2756);
    const dropInfopark = TripLocation(latitude: 10.0067, longitude: 76.3626);
    const pickupInfopark = TripLocation(latitude: 10.0067, longitude: 76.3626);
    const dropAirport = TripLocation(latitude: 10.1518, longitude: 76.4019);

    return [
      Trip(
        id: 'hd-1024',
        code: 'HD-1024',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 12, 5, 0),
        pickup: pickupMarine,
        destination: dropInfopark,
      ),
      Trip(
        id: 'hd-1031',
        code: 'HD-1031',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 12, 10, 30),
        pickup: pickupInfopark,
        destination: dropAirport,
      ),
      Trip(
        id: 'hd-1033',
        code: 'HD-1033',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 5, 5, 0),
        pickup: pickupInfopark,
        destination: dropAirport,
      ),
    ];
  }

  void _ensureNetwork() {
    if (simulateNetworkFailure) {
      throw Exception('No internet connection');
    }
  }

  int _indexOf(String tripId) => _trips.indexWhere((t) => t.id == tripId);

  @override
  Future<List<Trip>> fetchDriverTrips() async {
    _ensureNetwork();
    await Future<void>.delayed(const Duration(milliseconds: 10));
    return List<Trip>.from(_trips);
  }

  @override
  Future<Trip> startTrip({
    required String tripId,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) {
      throw Exception('Trip not found');
    }
    final current = _trips[index];
    if (current.status != TripStatus.assigned) {
      throw Exception('Trip is not Assigned');
    }
    _selfiesByTripId[tripId] = selfiePath;
    final updated = current.copyWith(
      status: TripStatus.ongoing,
      startedAt: timestamp,
    );
    _trips[index] = updated;
    return updated;
  }

  @override
  Future<void> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    if (_trips[index].status != TripStatus.ongoing) {
      throw Exception('Trip is not Ongoing');
    }
  }

  @override
  Future<void> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    final current = _trips[index];
    if (current.status != TripStatus.assigned) {
      throw Exception('Trip is not Assigned');
    }
    _trips[index] = current.copyWith(concernPending: true);
  }

  @override
  Future<void> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    if (_trips[index].status != TripStatus.ongoing) {
      throw Exception('Trip is not Ongoing');
    }
  }

  @override
  Future<CloseTripResult> verifyTripOtp({
    required String tripId,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    final current = _trips[index];
    if (current.status != TripStatus.ongoing) {
      throw Exception('Trip is not Ongoing');
    }
    if (otp != validOtp) {
      throw const WrongOtpException();
    }
    final updated = current.copyWith(
      status: TripStatus.closed,
      completedAt: timestamp,
      walletCreditAmount: walletCreditOnClose,
    );
    _trips[index] = updated;
    return CloseTripResult(
      trip: updated,
      walletCreditAmount: walletCreditOnClose,
    );
  }
}
