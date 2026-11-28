import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/exceptions/trip_remote_exceptions.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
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
      _vehicleChangeParentSeed(),
    ];
  }

  static TripModel _vehicleChangeParentSeed() {
    const parentId = 'hd-vc-1001';
    return TripModel(
      id: parentId,
      code: 'HD-VC-1001',
      driverId: defaultDriverId,
      status: TripStatus.assigned,
      scheduledAt: DateTime.utc(2026, 10, 12, 7, 0),
      pickupLat: 9.9312,
      pickupLng: 76.2673,
      dropLat: 10.0159,
      dropLng: 76.3419,
      scheduledLabel: 'Today · 12:30 PM',
      isToday: true,
      pickupAddress: 'Edappally Hub, Kochi',
      dropAddress: 'Kakkanad Yard, Kochi',
      company: 'HireD Fleet Ops',
      vehicleNeeded: 'Vehicle exchange',
      distanceKm: 28,
      etaMinutes: 70,
      contactName: 'Yard Desk',
      contactPhone: supportPhone,
      contactCompanyLabel: 'On-site contact · HireD Fleet Ops',
      notes: 'Hand over Vehicle 1, then collect Vehicle 2.',
      routeShortLabel: 'Edappally → Yard → Return',
      category: TripCategory.vehicleChange,
      legs: const [
        TripLeg(
          id: 'hd-vc-1001-leg1',
          code: 'HD-VC-1001-L1',
          legIndex: 1,
          status: TripStatus.assigned,
          pickup: TripLocation(latitude: 9.9312, longitude: 76.2673),
          destination: TripLocation(latitude: 10.0159, longitude: 76.3419),
          pickupAddress: 'Edappally Hub, Kochi',
          dropAddress: 'Kakkanad Yard, Kochi',
          vehicleNeeded: 'Sedan KA-01-AB-1234',
          distanceKm: 14,
          etaMinutes: 35,
          routeShortLabel: 'Hub → Yard (V1)',
          otpRequired: true,
        ),
        TripLeg(
          id: 'hd-vc-1001-leg2',
          code: 'HD-VC-1001-L2',
          legIndex: 2,
          status: TripStatus.assigned,
          pickup: TripLocation(latitude: 10.0159, longitude: 76.3419),
          destination: TripLocation(latitude: 9.9312, longitude: 76.2673),
          pickupAddress: 'Kakkanad Yard, Kochi',
          dropAddress: 'Edappally Hub, Kochi',
          vehicleNeeded: 'SUV KA-01-CD-5678',
          distanceKm: 14,
          etaMinutes: 35,
          routeShortLabel: 'Yard → Hub (V2)',
          otpRequired: true,
        ),
      ],
    );
  }

  /// Finds a top-level trip or a nested leg; returns parent index + optional leg.
  ({int parentIndex, int? legIndex})? _locate(String tripId) {
    final parentIndex = _indexOf(tripId);
    if (parentIndex >= 0) {
      return (parentIndex: parentIndex, legIndex: null);
    }
    for (var i = 0; i < _trips.length; i++) {
      final legs = _trips[i].legs;
      for (var j = 0; j < legs.length; j++) {
        if (legs[j].id == tripId) {
          return (parentIndex: i, legIndex: j);
        }
      }
    }
    return null;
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
  Future<String> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) async {
    _ensureNetwork();
    final key =
        'trip-start-selfies/dummy-driver/$tripId/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee0';
    _selfiesByTripId[tripId] = key;
    return key;
  }

  @override
  Future<Trip> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) async {
    _ensureNetwork();
    final located = _locate(tripId);
    if (located == null) {
      throw Exception('Trip not found');
    }
    final parent = _trips[located.parentIndex];
    final selfie = request.selfiePath?.trim();
    if (selfie == null || selfie.isEmpty) {
      throw Exception('Start selfie is required');
    }
    _selfiesByTripId[tripId] = selfie;

    // Nested Vehicle Change leg start → mutate leg, keep returning parent.
    if (located.legIndex != null) {
      final legPos = located.legIndex!;
      final leg = parent.legs[legPos];
      if (leg.status != TripStatus.assigned) {
        throw Exception('Trip is not Assigned');
      }
      if (leg.legIndex == 2) {
        final leg1 = parent.legs.firstWhere(
          (l) => l.legIndex == 1,
          orElse: () => parent.legs.first,
        );
        if (!leg1.isClosed) {
          throw Exception('Complete vehicle 1 before starting vehicle 2');
        }
      }
      final now = DateTime.now().toUtc();
      final updatedLegs = List<TripLeg>.from(parent.legs);
      updatedLegs[legPos] = leg.copyWith(
        status: TripStatus.ongoing,
        startedAt: now,
      );
      final updated = parent.copyWith(
        status: TripStatus.ongoing,
        startedAt: parent.startedAt ?? now,
        startOdometerReading: request.startOdometerReading,
        legs: updatedLegs,
      );
      _trips[located.parentIndex] = updated;
      return updated.toEntity();
    }

    if (parent.legs.isNotEmpty) {
      throw Exception('Start the vehicle legs, not the parent exchange trip');
    }
    if (parent.status != TripStatus.assigned) {
      throw Exception('Trip is not Assigned');
    }
    final updated = parent.copyWith(
      status: TripStatus.ongoing,
      startedAt: DateTime.now().toUtc(),
      startOdometerReading: request.startOdometerReading,
    );
    _trips[located.parentIndex] = updated;
    return updated.toEntity();
  }

  @override
  Future<TripEvidenceUploadUrl> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    return TripEvidenceUploadUrl(
      objectKey:
          'trips/$tripId/evidence/${evidenceType.apiValue.toLowerCase()}.jpg',
      uploadUrl: 'https://example.test/upload/${evidenceType.apiValue}',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 15)),
    );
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
    final located = _locate(tripId);
    if (located == null) throw Exception('Trip not found');
    final parent = _trips[located.parentIndex];
    if (located.legIndex != null) {
      final leg = parent.legs[located.legIndex!];
      if (leg.status != TripStatus.ongoing) {
        throw Exception('Trip is not Ongoing');
      }
      final updatedLegs = List<TripLeg>.from(parent.legs);
      updatedLegs[located.legIndex!] = leg.copyWith(
        hasExpenses: true,
        expensesTotal: leg.expensesTotal + amount,
      );
      _trips[located.parentIndex] = parent.copyWith(legs: updatedLegs);
      return;
    }
    if (parent.status != TripStatus.ongoing) {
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
  Future<CloseTripResult> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    _ensureNetwork();
    final located = _locate(tripId);
    if (located == null) throw Exception('Trip not found');
    final current = _trips[located.parentIndex];

    // Phase 1: OTP-only legacy path still works when photo path empty.
    final otp = request.otp;
    if (otp != null && otp.isNotEmpty && otp != validOtp) {
      throw const WrongOtpException();
    }

    // Nested Vehicle Change leg close.
    if (located.legIndex != null) {
      final legPos = located.legIndex!;
      final leg = current.legs[legPos];
      if (leg.status != TripStatus.ongoing) {
        throw Exception('Trip is not Ongoing');
      }
      final now = DateTime.now().toUtc();
      final flagged = request.gpsSignalPoor ||
          request.gpsDistanceKm == null ||
          (request.gpsDistanceKm == 0 &&
              request.endOdometerReading >
                  (current.startOdometerReading ?? 0));
      final updatedLegs = List<TripLeg>.from(current.legs);
      updatedLegs[legPos] = leg.copyWith(
        status: TripStatus.closed,
        completedAt: now,
      );
      final allClosed = updatedLegs.every((l) => l.isClosed);
      // Parent hold if this leg or any already-closed flagged exchange needs review.
      final parentHold = flagged ||
              current.payoutHoldStatus == TripPayoutHoldStatus.held
          ? TripPayoutHoldStatus.held
          : TripPayoutHoldStatus.none;
      final updated = current.copyWith(
        status: allClosed ? TripStatus.closed : TripStatus.ongoing,
        completedAt: allClosed ? now : current.completedAt,
        walletCreditAmount:
            allClosed && parentHold == TripPayoutHoldStatus.none
                ? walletCreditOnClose
                : null,
        endOdometerReading: request.endOdometerReading,
        payoutHoldStatus: parentHold,
        legs: updatedLegs,
      );
      _trips[located.parentIndex] = updated;
      return CloseTripResult(
        trip: updated.toEntity(),
        walletCreditAmount: allClosed && parentHold == TripPayoutHoldStatus.none
            ? walletCreditOnClose
            : 0,
        newWalletBalance: allClosed && parentHold == TripPayoutHoldStatus.none
            ? newWalletBalanceOnClose
            : 0,
        durationLabel: durationLabelOnClose,
        payoutHoldStatus: parentHold,
        explanationRequired: flagged,
      );
    }

    if (current.legs.isNotEmpty) {
      throw Exception('Close the vehicle legs, not the parent exchange trip');
    }
    if (current.status != TripStatus.ongoing) {
      throw Exception('Trip is not Ongoing');
    }
    // Simulate backend flag when GPS is missing/poor or client already explained.
    final flagged = request.gpsSignalPoor ||
        request.gpsDistanceKm == null ||
        (request.gpsDistanceKm == 0 &&
            request.endOdometerReading >
                (current.startOdometerReading ?? 0));
    final hold =
        flagged ? TripPayoutHoldStatus.held : TripPayoutHoldStatus.none;
    final updated = current.copyWith(
      status: TripStatus.closed,
      completedAt: DateTime.now().toUtc(),
      walletCreditAmount: walletCreditOnClose,
      endOdometerReading: request.endOdometerReading,
      payoutHoldStatus: hold,
    );
    _trips[located.parentIndex] = updated;
    return CloseTripResult(
      trip: updated.toEntity(),
      walletCreditAmount: walletCreditOnClose,
      newWalletBalance: newWalletBalanceOnClose,
      durationLabel: durationLabelOnClose,
      payoutHoldStatus: hold,
      explanationRequired: flagged,
    );
  }

  @override
  Future<DiscrepancyExplanationResult> submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) async {
    _ensureNetwork();
    final index = _indexOf(tripId);
    if (index < 0) throw Exception('Trip not found');
    final current = _trips[index];
    if (current.status != TripStatus.closed) {
      throw Exception('Trip must be closed before submitting explanation');
    }
    if (current.payoutHoldStatus != TripPayoutHoldStatus.held) {
      throw Exception('Trip is not pending review');
    }
    return DiscrepancyExplanationResult(
      tripId: tripId,
      driverExplanation: driverExplanation.trim(),
      payoutHoldStatus: TripPayoutHoldStatus.held,
    );
  }
}
