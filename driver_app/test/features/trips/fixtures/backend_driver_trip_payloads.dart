/// JSON fixtures shaped like `TripPresentationMapper.toDriverTrip` /
/// `DriverTrip` from `backend/src/modules/driver-trips/`.
///
/// Field names, casing, and nesting match the mapper output (not Flutter
/// model guesses). `startLocked` is included because the API sends it;
/// the app re-derives the same 1h buffer client-side.
library;

Map<String, dynamic> _coord(double lat, double lng) => {
      'latitude': lat,
      'longitude': lng,
    };

Map<String, dynamic> backendDriverTripBase({
  required String id,
  required String code,
  String driverId = 'drv-1',
  String status = 'assigned',
  String entityType = 'B2B',
  String category = 'DELIVERY',
  String? b2cType,
  bool otpRequired = true,
  List<Map<String, dynamic>>? customChecklistConfig,
  String? workType,
  String scheduledAt = '2026-11-24T04:30:00.000Z',
  String scheduledLabel = 'Today · 10:00 AM',
  bool isToday = true,
  bool startLocked = false,
  Map<String, dynamic>? latestConcern,
  String pickupAddress = 'Warehouse Gate A',
  String dropAddress = 'Client Site B',
  String? routeShortLabel = 'Gate A → Site B',
  String company = 'Acme Logistics',
  String vehicleNeeded = 'Tata Ace',
  double distanceKm = 12.5,
  int etaMinutes = 40,
  String contactName = 'Ravi Kumar',
  String contactPhone = '+919876543210',
  String contactCompanyLabel = 'Acme Logistics',
  String? notes,
  String? startedAt,
  String? completedAt,
  double? startOdometerReading,
  double? endOdometerReading,
  double? odometerDistanceKm,
  double? gpsDistanceKm,
  double? discrepancyPercent,
  String payoutHoldStatus = 'NONE',
  bool? explanationRequired,
  double? walletCreditAmount,
  bool hasCloseSelfie = false,
  String? parentTripId,
  int? legIndex,
  List<Map<String, dynamic>>? legs,
  Map<String, dynamic>? closureProgress,
}) {
  return {
    'id': id,
    'code': code,
    'driverId': driverId,
    'status': status,
    'entityType': entityType,
    'category': category,
    'b2cType': b2cType,
    'otpRequired': otpRequired,
    'customChecklistConfig': customChecklistConfig,
    'workType': workType,
    'scheduledAt': scheduledAt,
    'scheduledLabel': scheduledLabel,
    'isToday': isToday,
    'startLocked': startLocked,
    'latestConcern': latestConcern,
    'pickup': _coord(9.9772, 76.2756),
    'destination': _coord(10.0067, 76.3626),
    'pickupAddress': pickupAddress,
    'dropAddress': dropAddress,
    'routeShortLabel': routeShortLabel,
    'company': company,
    'vehicleNeeded': vehicleNeeded,
    'distanceKm': distanceKm,
    'etaMinutes': etaMinutes,
    'contactName': contactName,
    'contactPhone': contactPhone,
    'contactCompanyLabel': contactCompanyLabel,
    'notes': notes,
    'startedAt': startedAt,
    'completedAt': completedAt,
    'startOdometerReading': startOdometerReading,
    'endOdometerReading': endOdometerReading,
    'odometerDistanceKm': odometerDistanceKm,
    'gpsDistanceKm': gpsDistanceKm,
    'discrepancyPercent': discrepancyPercent,
    'payoutHoldStatus': payoutHoldStatus,
    'explanationRequired': ?explanationRequired,
    'walletCreditAmount': walletCreditAmount,
    'hasCloseSelfie': hasCloseSelfie,
    'parentTripId': parentTripId,
    'legIndex': legIndex,
    'legs': ?legs,
    'closureProgress': ?closureProgress,
  };
}

/// Nested leg object as emitted inside parent `legs[]` by the mapper.
Map<String, dynamic> backendDriverTripLeg({
  required String id,
  required String code,
  required int legIndex,
  String status = 'assigned',
  bool otpRequired = true,
  String pickupAddress = 'Yard North',
  String dropAddress = 'Yard South',
  String? routeShortLabel,
  String vehicleNeeded = 'Vehicle',
  double distanceKm = 5.0,
  int etaMinutes = 20,
  String? startedAt,
  String? completedAt,
  String payoutHoldStatus = 'NONE',
  // Optional enrichment present on DriverTripLeg type; not always mapped today.
  bool? hasExpenses,
  double? expensesTotal,
}) {
  return {
    'id': id,
    'code': code,
    'legIndex': legIndex,
    'status': status,
    'otpRequired': otpRequired,
    'pickup': _coord(9.98 + legIndex * 0.01, 76.28 + legIndex * 0.01),
    'destination': _coord(9.99 + legIndex * 0.01, 76.29 + legIndex * 0.01),
    'pickupAddress': pickupAddress,
    'dropAddress': dropAddress,
    'routeShortLabel': routeShortLabel,
    'vehicleNeeded': vehicleNeeded,
    'distanceKm': distanceKm,
    'etaMinutes': etaMinutes,
    'startedAt': startedAt,
    'completedAt': completedAt,
    'payoutHoldStatus': payoutHoldStatus,
    'hasExpenses': ?hasExpenses,
    'expensesTotal': ?expensesTotal,
  };
}

Map<String, dynamic> deliveryAssignedPayload({bool startLocked = false}) =>
    backendDriverTripBase(
      id: 'trip-delivery-1',
      code: 'HD-DEL-1001',
      category: 'DELIVERY',
      status: 'assigned',
      startLocked: startLocked,
      otpRequired: true,
    );

Map<String, dynamic> deliveryOngoingPayload() => backendDriverTripBase(
      id: 'trip-delivery-1',
      code: 'HD-DEL-1001',
      category: 'DELIVERY',
      status: 'ongoing',
      startLocked: false,
      startedAt: '2026-11-24T04:45:00.000Z',
      startOdometerReading: 12000,
    );

Map<String, dynamic> returnAssignedPayload() => backendDriverTripBase(
      id: 'trip-return-1',
      code: 'HD-RET-2001',
      category: 'RETURN',
      status: 'assigned',
      pickupAddress: 'Client Site B',
      dropAddress: 'Yard Receiver Desk',
      vehicleNeeded: '14ft Truck',
      otpRequired: true,
    );

Map<String, dynamic> otherWorksOngoingPayload() => backendDriverTripBase(
      id: 'trip-ow-1',
      code: 'HD-OW-3001',
      category: 'OTHER_WORKS',
      status: 'ongoing',
      otpRequired: false,
      workType: 'Yard cleanup duty',
      startedAt: '2026-11-24T05:00:00.000Z',
      customChecklistConfig: [
        {'id': 'gloves', 'label': 'Wear safety gloves', 'required': true},
        {'id': 'helmet', 'label': 'Hard hat on', 'required': false},
      ],
      notes: 'Yard cleanup duty',
    );

Map<String, dynamic> otherWorksTypedChecklistAssignedPayload({
  bool otpRequired = false,
}) =>
    backendDriverTripBase(
      id: 'trip-ow-typed-1',
      code: 'HD-OW-3002',
      category: 'OTHER_WORKS',
      status: 'assigned',
      otpRequired: otpRequired,
      workType: 'Refuel',
      customChecklistConfig: [
        {
          'id': 'chk-1',
          'label': 'Confirm tank cap',
          'type': 'checkbox',
          'required': true,
        },
        {
          'id': 'chk-2',
          'label': 'Upload fuel bill photo',
          'type': 'photo',
          'required': true,
        },
        {
          'id': 'chk-3',
          'label': 'Liters filled',
          'type': 'number',
          'required': true,
        },
        {
          'id': 'chk-4',
          'label': 'Attendant name',
          'type': 'text',
          'required': false,
        },
      ],
    );

Map<String, dynamic> b2cRoundTripAssignedPayload() => backendDriverTripBase(
      id: 'trip-b2c-1',
      code: 'HD-B2C-4001',
      entityType: 'B2C',
      category: 'DELIVERY',
      b2cType: 'ROUND_TRIP',
      status: 'assigned',
      company: 'HireD B2C',
      contactCompanyLabel: 'Customer',
      otpRequired: true,
    );

/// Parent Vehicle Change with both legs assigned (pre-start).
Map<String, dynamic> vehicleChangeParentAssignedPayload() =>
    backendDriverTripBase(
      id: 'trip-vc-parent',
      code: 'HD-VC-5001',
      category: 'VEHICLE_CHANGE',
      status: 'assigned',
      otpRequired: true,
      vehicleNeeded: 'Exchange pair',
      pickupAddress: 'Depot A',
      dropAddress: 'Depot B',
      legs: [
        backendDriverTripLeg(
          id: 'trip-vc-leg-1',
          code: 'HD-VC-5001-L1',
          legIndex: 1,
          status: 'assigned',
          pickupAddress: 'Depot A',
          dropAddress: 'Handover Point',
          vehicleNeeded: 'Maruti Eeco',
          otpRequired: true,
        ),
        backendDriverTripLeg(
          id: 'trip-vc-leg-2',
          code: 'HD-VC-5001-L2',
          legIndex: 2,
          status: 'assigned',
          pickupAddress: 'Handover Point',
          dropAddress: 'Depot B',
          vehicleNeeded: 'Mahindra Bolero',
          otpRequired: true,
        ),
      ],
    );

/// Parent after Leg 1 started; Leg 2 still assigned.
Map<String, dynamic> vehicleChangeParentLeg1OngoingPayload({
  bool leg1HasExpenses = false,
}) =>
    backendDriverTripBase(
      id: 'trip-vc-parent',
      code: 'HD-VC-5001',
      category: 'VEHICLE_CHANGE',
      status: 'ongoing',
      startedAt: '2026-11-24T05:10:00.000Z',
      legs: [
        backendDriverTripLeg(
          id: 'trip-vc-leg-1',
          code: 'HD-VC-5001-L1',
          legIndex: 1,
          status: 'ongoing',
          startedAt: '2026-11-24T05:10:00.000Z',
          pickupAddress: 'Depot A',
          dropAddress: 'Handover Point',
          vehicleNeeded: 'Maruti Eeco',
          hasExpenses: leg1HasExpenses,
          expensesTotal: leg1HasExpenses ? 150 : 0,
        ),
        backendDriverTripLeg(
          id: 'trip-vc-leg-2',
          code: 'HD-VC-5001-L2',
          legIndex: 2,
          status: 'assigned',
          pickupAddress: 'Handover Point',
          dropAddress: 'Depot B',
          vehicleNeeded: 'Mahindra Bolero',
        ),
      ],
    );

/// Resume: Leg 1 closed, Leg 2 assigned (mapper embeds children on parent).
Map<String, dynamic> vehicleChangeParentResumeLeg2Payload() =>
    backendDriverTripBase(
      id: 'trip-vc-parent',
      code: 'HD-VC-5001',
      category: 'VEHICLE_CHANGE',
      status: 'ongoing',
      startedAt: '2026-11-24T05:10:00.000Z',
      legs: [
        backendDriverTripLeg(
          id: 'trip-vc-leg-1',
          code: 'HD-VC-5001-L1',
          legIndex: 1,
          status: 'closed',
          startedAt: '2026-11-24T05:10:00.000Z',
          completedAt: '2026-11-24T06:00:00.000Z',
          pickupAddress: 'Depot A',
          dropAddress: 'Handover Point',
          vehicleNeeded: 'Maruti Eeco',
          payoutHoldStatus: 'NONE',
          hasExpenses: true,
          expensesTotal: 80,
        ),
        backendDriverTripLeg(
          id: 'trip-vc-leg-2',
          code: 'HD-VC-5001-L2',
          legIndex: 2,
          status: 'assigned',
          pickupAddress: 'Handover Point',
          dropAddress: 'Depot B',
          vehicleNeeded: 'Mahindra Bolero',
        ),
      ],
    );

/// Parent hold bubbles up when any leg is PENDING_REVIEW (mapper.resolvePayoutHoldStatus).
Map<String, dynamic> vehicleChangeParentHeldFromLegPayload() =>
    backendDriverTripBase(
      id: 'trip-vc-parent',
      code: 'HD-VC-5001',
      category: 'VEHICLE_CHANGE',
      status: 'ongoing',
      startedAt: '2026-11-24T05:10:00.000Z',
      // Parent commercial may still be NONE; API resolves to PENDING_REVIEW.
      payoutHoldStatus: 'PENDING_REVIEW',
      walletCreditAmount: null,
      legs: [
        backendDriverTripLeg(
          id: 'trip-vc-leg-1',
          code: 'HD-VC-5001-L1',
          legIndex: 1,
          status: 'closed',
          completedAt: '2026-11-24T06:00:00.000Z',
          payoutHoldStatus: 'PENDING_REVIEW',
          hasExpenses: true,
        ),
        backendDriverTripLeg(
          id: 'trip-vc-leg-2',
          code: 'HD-VC-5001-L2',
          legIndex: 2,
          status: 'ongoing',
          startedAt: '2026-11-24T06:05:00.000Z',
          payoutHoldStatus: 'NONE',
        ),
      ],
    );

Map<String, dynamic> vehicleChangeParentClosedPayload() =>
    backendDriverTripBase(
      id: 'trip-vc-parent',
      code: 'HD-VC-5001',
      category: 'VEHICLE_CHANGE',
      status: 'closed',
      startedAt: '2026-11-24T05:10:00.000Z',
      completedAt: '2026-11-24T07:00:00.000Z',
      payoutHoldStatus: 'NONE',
      walletCreditAmount: 450,
      legs: [
        backendDriverTripLeg(
          id: 'trip-vc-leg-1',
          code: 'HD-VC-5001-L1',
          legIndex: 1,
          status: 'closed',
          completedAt: '2026-11-24T06:00:00.000Z',
          hasExpenses: true,
        ),
        backendDriverTripLeg(
          id: 'trip-vc-leg-2',
          code: 'HD-VC-5001-L2',
          legIndex: 2,
          status: 'closed',
          completedAt: '2026-11-24T07:00:00.000Z',
          hasExpenses: true,
        ),
      ],
    );

/// Close response when cross-check flags discrepancy (lifecycle sets explanationRequired).
Map<String, dynamic> deliveryCloseExplanationRequiredPayload() =>
    backendDriverTripBase(
      id: 'trip-delivery-1',
      code: 'HD-DEL-1001',
      category: 'DELIVERY',
      status: 'closed',
      startedAt: '2026-11-24T04:45:00.000Z',
      completedAt: '2026-11-24T06:00:00.000Z',
      startOdometerReading: 12000,
      endOdometerReading: 12025,
      odometerDistanceKm: 25,
      gpsDistanceKm: 12,
      discrepancyPercent: 108.3,
      payoutHoldStatus: 'PENDING_REVIEW',
      explanationRequired: true,
      walletCreditAmount: null,
      hasCloseSelfie: true,
    );

/// List envelope from GET driver trips: `{ trips: DriverTrip[] }`.
Map<String, dynamic> backendDriverTripsListPayload(
  List<Map<String, dynamic>> trips,
) =>
    {'trips': trips};

/// Updated API shape: vehicle, secondaryVehicle, vehicleChangeDetails,
/// contactEmail, startLocation, expenses (Dec 2026 backend update).
Map<String, dynamic> vehicleChangeWithVehiclesPayload() {
  Map<String, dynamic> vehicle(
    String id,
    String model,
    String reg,
    String transmission,
    String fuel,
    String type,
  ) =>
      {
        'id': id,
        'makeAndModel': model,
        'registrationNumber': reg,
        'transmission': transmission,
        'fuelType': fuel,
        'vehicleType': type,
        'automatic': transmission == 'AUTOMATIC',
        'isElectric': false,
      };

  final primary =
      vehicle('veh-1', 'Maruti Dzire', 'KL07AA1111', 'MANUAL', 'PETROL', 'SEDAN');
  final secondary = vehicle(
      'veh-2', 'Hyundai Creta', 'KL07BB2222', 'AUTOMATIC', 'DIESEL', 'SUV');

  return {
    ...backendDriverTripBase(
      id: 'vc-new-1',
      code: 'TRP-20261202-4036',
      category: 'VEHICLE_CHANGE',
      status: 'ongoing',
      startedAt: '2026-12-02T18:30:00.000Z',
      startOdometerReading: 42100,
    ),
    'contactEmail': 'john@jdprivate.example',
    'startLocation': _coord(9.972516, 76.396526),
    'vehicle': primary,
    'secondaryVehicle': secondary,
    'vehicleChangeDetails': {
      'primaryVehicle': primary,
      'secondaryVehicle': secondary,
      'legs': [
        {
          'leg': 1,
          'role': 'PRIMARY',
          'vehicle': primary,
          'pickup': _coord(9.972516, 76.396526),
          'destination': _coord(9.933343, 76.439387),
          'pickupAddress': 'Ambalamugal',
          'dropAddress': 'Thiruvaniyoor',
          'routeShortLabel': 'Ambalamugal → Thiruvaniyoor',
          'distanceKm': 8,
          'etaMinutes': 16,
        },
        {
          'leg': 2,
          'role': 'SECONDARY',
          'vehicle': secondary,
          'pickup': _coord(9.933343, 76.439387),
          'destination': _coord(9.972516, 76.396526),
          'pickupAddress': 'Thiruvaniyoor',
          'dropAddress': 'Ambalamugal',
          'routeShortLabel': 'Thiruvaniyoor → Ambalamugal',
          'distanceKm': 8,
          'etaMinutes': 16,
        },
      ],
    },
    'expenses': [
      {
        'id': 'exp-uuid',
        'type': 'TOLL',
        'amount': 150,
        'description': 'NH bypass toll',
        'receiptPath': 'trip-expenses/exp-uuid.jpg',
        'status': 'SUBMITTED',
        'createdAt': '2026-12-02T18:35:00.000Z',
      },
    ],
  };
}

/// Real flat Vehicle Change response (TRP-20261203-2020, Dec 2026):
/// single assigned trip, both routes only in `vehicleChangeDetails.legs`.
Map<String, dynamic> vehicleChangeFlatAssignedPayload() {
  Map<String, dynamic> vehicle(String id, String model, String reg) => {
        'id': id,
        'makeAndModel': model,
        'registrationNumber': reg,
        'transmission': 'MANUAL',
        'fuelType': 'PETROL',
        'vehicleType': 'CAR',
        'automatic': false,
        'isElectric': false,
      };

  final primary = vehicle(
    '3c71dbe4-cd9d-4974-85cd-5ea3597393ee',
    'Innova',
    'KL-43-FCG-5676',
  );
  final secondary = vehicle(
    '20a5812b-4371-47d4-a74e-8f5bb21e45fe',
    'Bhhujar',
    'KL-65-BHD-9090',
  );
  const pickupAddress =
      'PRWA-51, Palathuruth, Ponnurunni, Vyttila, Kochi, Keralam 682017, India';
  const dropAddress =
      'SNRA/53, Padamughal, Kochi, Kakkanad, Keralam 682030, India';

  return {
    ...backendDriverTripBase(
      id: 'fc89c09a-ab5a-4449-bb6d-c20fd2caa8b3',
      code: 'TRP-20261203-2020',
      category: 'VEHICLE_CHANGE',
      status: 'assigned',
      company: 'John Honay',
      contactName: 'Sanjana',
      contactPhone: '+919900990099',
      contactCompanyLabel: 'John Honay',
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      distanceKm: 5.84,
      etaMinutes: 12,
      notes: 'Priority dispatch',
    ),
    'pickup': _coord(9.980063, 76.299428),
    'destination': _coord(10.00307, 76.335154),
    'pickupShortName': 'PRWA-51',
    'dropShortName': 'SNRA/53',
    'routeShortLabel': 'PRWA-51 -> SNRA/53',
    'vehicle': primary,
    'secondaryVehicle': secondary,
    'vehicleChangeDetails': {
      'primaryVehicle': primary,
      'secondaryVehicle': secondary,
      'legs': [
        {
          'leg': 1,
          'role': 'PRIMARY',
          'vehicle': primary,
          'pickup': _coord(9.980063, 76.299428),
          'destination': _coord(10.00307, 76.335154),
          'pickupAddress': pickupAddress,
          'dropAddress': dropAddress,
          'pickupShortName': 'PRWA-51',
          'dropShortName': 'SNRA/53',
          'routeShortLabel': 'PRWA-51 -> SNRA/53',
          'distanceKm': 5.84,
          'etaMinutes': 12,
        },
        {
          'leg': 2,
          'role': 'SECONDARY',
          'vehicle': secondary,
          'pickup': _coord(10.00307, 76.335154),
          'destination': _coord(9.980063, 76.299428),
          'pickupAddress': dropAddress,
          'dropAddress': pickupAddress,
          'pickupShortName': 'SNRA/53',
          'dropShortName': 'PRWA-51',
          'routeShortLabel': 'SNRA/53 -> PRWA-51',
          'distanceKm': 5.84,
          'etaMinutes': 12,
        },
      ],
    },
  };
}

/// Flat VC payload plus the `legs[]` lifecycle the backend emits since the
/// per-leg flow: both legs share the trip id and are told apart by legIndex.
Map<String, dynamic> vehicleChangeBackendLegsPayload({
  String status = 'assigned',
  String leg1Status = 'assigned',
  String leg2Status = 'assigned',
}) {
  const tripId = 'fc89c09a-ab5a-4449-bb6d-c20fd2caa8b3';
  const pickupAddress =
      'PRWA-51, Palathuruth, Ponnurunni, Vyttila, Kochi, Keralam 682017, India';
  const dropAddress =
      'SNRA/53, Padamughal, Kochi, Kakkanad, Keralam 682030, India';

  Map<String, dynamic> leg(int index, String legStatus, bool primary) => {
        'id': tripId,
        'code': 'TRP-20261203-2020',
        'legIndex': index,
        'status': legStatus,
        'pickup': primary ? _coord(9.980063, 76.299428) : _coord(10.00307, 76.335154),
        'destination':
            primary ? _coord(10.00307, 76.335154) : _coord(9.980063, 76.299428),
        'pickupAddress': primary ? pickupAddress : dropAddress,
        'dropAddress': primary ? dropAddress : pickupAddress,
        'pickupShortName': primary ? 'PRWA-51' : 'SNRA/53',
        'dropShortName': primary ? 'SNRA/53' : 'PRWA-51',
        'vehicleNeeded':
            primary ? 'Innova · KL-43-FCG-5676' : 'Bhhujar · KL-65-BHD-9090',
        'distanceKm': 5.84,
        'etaMinutes': 12,
        'routeShortLabel': primary ? 'PRWA-51 -> SNRA/53' : 'SNRA/53 -> PRWA-51',
        'startedAt': legStatus == 'assigned' ? null : '2026-12-03T01:10:00.000Z',
        'completedAt': legStatus == 'closed' ? '2026-12-03T01:40:00.000Z' : null,
        'otpRequired': true,
        'hasExpenses': legStatus == 'closed',
        'expensesTotal': legStatus == 'closed' ? 150 : 0,
      };

  return {
    ...vehicleChangeFlatAssignedPayload(),
    'status': status,
    if (status != 'assigned') 'startedAt': '2026-12-03T01:10:00.000Z',
    'legs': [leg(1, leg1Status, true), leg(2, leg2Status, false)],
  };
}

Map<String, dynamic> ongoingResumableClosurePayload({
  int savedExpenseCount = 0,
  bool zeroExpensesConfirmed = false,
  bool closureEvidenceSubmitted = false,
  bool otpRequired = true,
  String emailRequestStatus = 'NOT_REQUESTED',
  String? emailLinkExpiresAt,
  String nextStep = 'EXPENSES',
  bool hasCloseSelfie = false,
  String category = 'DELIVERY',
}) =>
    backendDriverTripBase(
      id: 'trip-resume-1',
      code: 'HD-RES-6001',
      category: category,
      status: 'ongoing',
      otpRequired: otpRequired,
      hasCloseSelfie: hasCloseSelfie,
      startedAt: '2026-11-24T04:45:00.000Z',
      startOdometerReading: 12000,
      // Live backend keys (TripClosureProgress), not legacy app-invented keys.
      closureProgress: {
        'expenseCount': savedExpenseCount,
        'zeroExpensesConfirmed': zeroExpensesConfirmed,
        'evidenceSubmitted': closureEvidenceSubmitted,
        'otpRequired': otpRequired,
        'emailStatus': emailRequestStatus,
        'emailLinkExpiresAt': emailLinkExpiresAt,
        'nextStep': nextStep,
      },
    );
