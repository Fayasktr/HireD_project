/// Presentation enrichment for domain trips (addresses / labels not on Trip).
///
/// Used until the remote API returns full display payloads.
class TripDisplayCatalog {
  TripDisplayCatalog._();

  static const String supportPhone = '+919847012345';
  static const double newWalletBalanceRupees = 4105;
  static const String mockDurationLabel = '52 min';

  static TripDisplayInfo? infoFor(String tripId) => _byId[tripId];

  static const Map<String, TripDisplayInfo> _byId = {
    'hd-1024': TripDisplayInfo(
      scheduledLabel: 'Today · 10:30 AM',
      isToday: true,
      startLocked: false,
      pickupLabel: 'PICKUP',
      pickupAddress: 'Marine Drive, Ernakulam',
      dropLabel: 'DROP',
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
    'hd-1031': TripDisplayInfo(
      scheduledLabel: 'Today · 4:00 PM',
      isToday: true,
      startLocked: false,
      pickupLabel: 'PICKUP',
      pickupAddress: 'Infopark Phase 1, Kakkanad',
      dropLabel: 'DROP',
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
    'hd-1033': TripDisplayInfo(
      scheduledLabel: 'Mon, 5 Oct, 10:30 AM',
      isToday: false,
      startLocked: true,
      pickupLabel: 'PICKUP',
      pickupAddress: 'Infopark Phase 1, Kakkanad, Kochi',
      dropLabel: 'DROP',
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
  };
}

/// Presentation-only fields keyed by trip id.
class TripDisplayInfo {
  const TripDisplayInfo({
    required this.scheduledLabel,
    required this.isToday,
    required this.startLocked,
    required this.pickupLabel,
    required this.pickupAddress,
    required this.dropLabel,
    required this.dropAddress,
    required this.company,
    required this.vehicleNeeded,
    required this.distanceKm,
    required this.etaMinutes,
    required this.contactName,
    required this.contactPhone,
    required this.contactCompanyLabel,
    required this.notes,
    required this.routeShortLabel,
  });

  final String scheduledLabel;
  final bool isToday;
  final bool startLocked;
  final String pickupLabel;
  final String pickupAddress;
  final String dropLabel;
  final String dropAddress;
  final String company;
  final String vehicleNeeded;
  final double distanceKm;
  final int etaMinutes;
  final String contactName;
  final String contactPhone;
  final String contactCompanyLabel;
  final String? notes;
  final String routeShortLabel;
}
