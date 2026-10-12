import 'package:driver_app/features/trips/data/trip_ui_models.dart';

/// Phase 1 hard-coded trips and constants. Remove for Phase 3.
// PHASE1-DUMMY
class TripDummyData {
  TripDummyData._();

  // PHASE1-DUMMY
  static const String dummyOtp = '123456';

  // PHASE1-DUMMY
  static const double walletCreditRupees = 855;

  // PHASE1-DUMMY
  static const double newWalletBalanceRupees = 4105;

  // PHASE1-DUMMY
  static const String supportPhone = '+919847012345';

  // PHASE1-DUMMY
  static const TripLatLng marineDrive = TripLatLng(
    latitude: 9.9772,
    longitude: 76.2756,
  );

  // PHASE1-DUMMY
  static const TripLatLng infopark = TripLatLng(
    latitude: 10.0067,
    longitude: 76.3626,
  );

  // PHASE1-DUMMY
  static const TripLatLng cochinAirport = TripLatLng(
    latitude: 10.1518,
    longitude: 76.4019,
  );

  /// Fresh mutable copies for the Trips tab.
  // PHASE1-DUMMY
  static List<TripUiModel> createInitialTrips() {
    return [
      TripUiModel(
        id: 'hd-1024',
        code: 'HD-1024',
        status: TripUiStatus.assigned,
        scheduledLabel: 'Today · 10:30 AM',
        isToday: true,
        pickupLabel: 'PICKUP',
        pickupAddress: 'Marine Drive, Ernakulam',
        dropLabel: 'DROP',
        dropAddress: 'Infopark, Kakkanad',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 14,
        etaMinutes: 35,
        pickupCoord: marineDrive,
        dropCoord: infopark,
        contact: const TripContactUi(
          name: 'Nikhil Menon',
          phone: '+919847012345',
          companyLabel: 'On-site contact · Sharma Travels',
        ),
        notes: 'Pickup from main lobby. Passenger has 2 suitcases.',
        routeShortLabel: 'Marine Drive → Infopark',
      ),
      TripUiModel(
        id: 'hd-1031',
        code: 'HD-1031',
        status: TripUiStatus.assigned,
        scheduledLabel: 'Today · 4:00 PM',
        isToday: true,
        pickupLabel: 'PICKUP',
        pickupAddress: 'Infopark Phase 1, Kakkanad',
        dropLabel: 'DROP',
        dropAddress: 'Cochin International Airport',
        company: 'Nair Logistics',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 34,
        etaMinutes: 45,
        pickupCoord: infopark,
        dropCoord: cochinAirport,
        contact: const TripContactUi(
          name: 'Nikhil Menon',
          phone: '+919847012345',
          companyLabel: 'On-site contact · Nair Logistics',
        ),
        notes: null,
        routeShortLabel: 'Infopark → Airport',
      ),
      TripUiModel(
        id: 'hd-1033',
        code: 'HD-1033',
        status: TripUiStatus.assignedStartLocked,
        scheduledLabel: 'Mon, 5 Oct, 10:30 AM',
        isToday: false,
        pickupLabel: 'PICKUP',
        pickupAddress: 'Infopark Phase 1, Kakkanad, Kochi',
        dropLabel: 'DROP',
        dropAddress: 'Cochin International Airport, Nedumbassery',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 34,
        etaMinutes: 45,
        pickupCoord: infopark,
        dropCoord: cochinAirport,
        contact: const TripContactUi(
          name: 'Nikhil Menon',
          phone: '+919847012345',
          companyLabel: 'On-site contact · Sharma Travels',
        ),
        notes: 'Pickup from main lobby. Passenger has 2 suitcases.',
        routeShortLabel: 'Infopark → Airport',
      ),
    ];
  }
}
