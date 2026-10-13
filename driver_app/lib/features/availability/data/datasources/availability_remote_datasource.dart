import 'package:driver_app/features/availability/data/dto/availability_dto.dart';

/// Remote API for driver unavailability.
abstract class AvailabilityRemoteDataSource {
  Future<AvailabilityDto> fetchAvailability();

  Future<AvailabilityDto> saveUnavailableDates({
    required List<String> unavailableDates,
  });

  Future<AvailabilityDto> removeUnavailableDate({
    required String date,
  });
}

/// In-memory stand-in until the availability HTTP API is available.
///
/// Holds draft-persisted dates for the running app session so Phase 3 can
/// exercise load / save / remove without a backend endpoint.
class InMemoryAvailabilityRemoteDataSource
    implements AvailabilityRemoteDataSource {
  InMemoryAvailabilityRemoteDataSource({
    this.driverId = 'DRV-001',
    List<String>? unavailableDates,
    List<String>? tripAssignedDates,
  })  : _unavailableDates = List<String>.from(unavailableDates ?? const []),
        _tripAssignedDates = List<String>.from(tripAssignedDates ?? const []);

  final String driverId;
  final List<String> _unavailableDates;
  final List<String> _tripAssignedDates;

  @override
  Future<AvailabilityDto> fetchAvailability() async {
    return AvailabilityDto(
      driverId: driverId,
      unavailableDates: List.unmodifiable(_unavailableDates),
      tripAssignedDates: List.unmodifiable(_tripAssignedDates),
    );
  }

  @override
  Future<AvailabilityDto> saveUnavailableDates({
    required List<String> unavailableDates,
  }) async {
    _unavailableDates
      ..clear()
      ..addAll(unavailableDates);
    return AvailabilityDto(
      driverId: driverId,
      unavailableDates: List.unmodifiable(_unavailableDates),
      tripAssignedDates: List.unmodifiable(_tripAssignedDates),
    );
  }

  @override
  Future<AvailabilityDto> removeUnavailableDate({
    required String date,
  }) async {
    _unavailableDates.remove(date);
    return AvailabilityDto(
      driverId: driverId,
      unavailableDates: List.unmodifiable(_unavailableDates),
      tripAssignedDates: List.unmodifiable(_tripAssignedDates),
    );
  }
}
