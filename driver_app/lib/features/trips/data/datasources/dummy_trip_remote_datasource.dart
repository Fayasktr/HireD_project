import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/exceptions/trip_remote_exceptions.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// In-memory trip API (dummy responses until the real backend is wired).
class DummyTripRemoteDataSource implements TripRemoteDataSource {
  DummyTripRemoteDataSource({
    List<TripModel>? seedTrips,
    this.validOtp = '123456',
    this.walletCreditOnClose = 855,
    this.newWalletBalanceOnClose = 4105,
    this.durationLabelOnClose = '52 min',
    this.simulateNetworkFailure = false,
  }) : _trips = List<TripModel>.from(seedTrips ?? _defaultSeed());

  static const String defaultDriverId = 'driver-1';
  static const String supportPhone = '+919847012345';

  final String validOtp;
  final double walletCreditOnClose;
  final double newWalletBalanceOnClose;
  final String durationLabelOnClose;
  bool simulateNetworkFailure;

  final List<TripModel> _trips;
  final Map<String, String> _selfiesByTripId = {};
  final Set<String> _closeSelfieVerifiedTripIds = {};

  List<TripModel> get tripModels => List.unmodifiable(_trips);

  static List<TripModel> _defaultSeed() {
    return [
      TripModel(
        id: 'hd-1024',
        code: 'HD-1024',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 12, 5, 0),
        pickupLat: 9.9772,
        pickupLng: 76.2756,
        dropLat: 10.0067,
        dropLng: 76.3626,
        scheduledLabel: 'Today · 10:30 AM',
        isToday: true,
        startLocked: false,
        pickupAddress: 'Marine Drive, Ernakulam',
        dropAddress: 'Infopark, Kakkanad',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 14,
        etaMinutes: 35,
        contactName: 'Nikhil Menon',
        contactPhone: supportPhone,
        contactCompanyLabel: 'On-site contact · Sharma Travels',
        notes: 'Pickup from main lobby. Passenger has 2 suitcases.',
        routeShortLabel: 'Marine Drive → Infopark',
      ),
      TripModel(
        id: 'hd-1031',
        code: 'HD-1031',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 12, 10, 30),
        pickupLat: 10.0067,
        pickupLng: 76.3626,
        dropLat: 10.1518,
        dropLng: 76.4019,
        scheduledLabel: 'Today · 4:00 PM',
        isToday: true,
        startLocked: false,
        pickupAddress: 'Infopark Phase 1, Kakkanad',
        dropAddress: 'Cochin International Airport',
        company: 'Nair Logistics',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 34,
        etaMinutes: 45,
        contactName: 'Nikhil Menon',
        contactPhone: supportPhone,
        contactCompanyLabel: 'On-site contact · Nair Logistics',
        notes: null,
        routeShortLabel: 'Infopark → Airport',
      ),
      TripModel(
        id: 'hd-1033',
        code: 'HD-1033',
        driverId: defaultDriverId,
        status: TripStatus.assigned,
        scheduledAt: DateTime.utc(2026, 10, 5, 5, 0),
        pickupLat: 10.0067,
        pickupLng: 76.3626,
        dropLat: 10.1518,
        dropLng: 76.4019,
        scheduledLabel: 'Mon, 5 Oct, 10:30 AM',
        isToday: false,
        startLocked: true,
        pickupAddress: 'Infopark Phase 1, Kakkanad, Kochi',
        dropAddress: 'Cochin International Airport, Nedumbassery',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 34,
        etaMinutes: 45,
        contactName: 'Nikhil Menon',
        contactPhone: supportPhone,
        contactCompanyLabel: 'On-site contact · Sharma Travels',
        notes: 'Pickup from main lobby. Passenger has 2 suitcases.',
        routeShortLabel: 'Infopark → Airport',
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
    return _trips.map((m) => m.toEntity()).toList(growable: false);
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
    return updated.toEntity();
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
    _trips[index] = current.copyWith(
      latestConcern: TripLatestConcern.pendingReview(),
    );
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
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    if (_trips[index].status != TripStatus.ongoing) {
      throw Exception('Trip is not Ongoing');
    }
    if (selfiePath.trim().isEmpty) {
      throw const ServerException('A selfie is required to finish');
    }
    _closeSelfieVerifiedTripIds.add(tripId);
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
    if (!_closeSelfieVerifiedTripIds.contains(tripId)) {
      throw const ServerException('Close selfie must be verified before OTP');
    }
    if (otp != validOtp) {
      throw const WrongOtpException();
    }
    _closeSelfieVerifiedTripIds.remove(tripId);
    final updated = current.copyWith(
      status: TripStatus.closed,
      completedAt: timestamp,
      walletCreditAmount: walletCreditOnClose,
    );
    _trips[index] = updated;
    return CloseTripResult(
      trip: updated.toEntity(),
      walletCreditAmount: walletCreditOnClose,
      newWalletBalance: newWalletBalanceOnClose,
      durationLabel: durationLabelOnClose,
    );
  }
}
