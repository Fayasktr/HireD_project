import 'package:driver_app/features/availability/data/availability_api_endpoints.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:flutter/foundation.dart';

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

/// Dummy remote that mimics HTTP by reading/writing JSON maps.
///
/// Seed data and every response go through [AvailabilityDto.fromMap] /
/// [AvailabilityDto.toMap] so the wire shape matches the real API.
class DummyAvailabilityRemoteDataSource
    implements AvailabilityRemoteDataSource {
  DummyAvailabilityRemoteDataSource({
    Map<String, dynamic>? initialJson,
  }) : _json = Map<String, dynamic>.from(
          initialJson ?? _defaultSeedJson,
        );

  /// In-memory "server" payload — always a plain JSON map.
  Map<String, dynamic> _json;

  /// Sample GET `/driver/availability` body (same as the API brief).
  static const Map<String, dynamic> _defaultSeedJson = {
    'driverId': 'DRV-001',
    'unavailableDates': [
      '2026-10-14',
      '2026-10-15',
      '2026-10-21',
    ],
    'tripAssignedDates': [
      '2026-10-03',
      '2026-10-05',
    ],
  };

  @override
  Future<AvailabilityDto> fetchAvailability() async {
    debugPrint(
      'Availability dummy GET ${AvailabilityApiEndpoints.getAvailabilityApiEndpoint}',
    );
    // Simulate decoding the HTTP JSON body into a model.
    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }

  @override
  Future<AvailabilityDto> saveUnavailableDates({
    required List<String> unavailableDates,
  }) async {
    debugPrint(
      'Availability dummy PUT ${AvailabilityApiEndpoints.saveAvailabilityApiEndpoint}',
    );

    // Same body the real client will encode for PUT.
    final requestBody = AvailabilityDto.saveRequestMap(
      unavailableDates: unavailableDates,
    );

    final updated = Map<String, dynamic>.from(_json)
      ..['unavailableDates'] =
          List<String>.from(requestBody['unavailableDates'] as List);

    _json = updated;

    // Simulate decoding the PUT response body.
    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }

  @override
  Future<AvailabilityDto> removeUnavailableDate({
    required String date,
  }) async {
    debugPrint(
      'Availability dummy DELETE '
      '${AvailabilityApiEndpoints.removeUnavailableDateApiEndpoint(date)}',
    );

    final current = AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
    final nextDates = current.unavailableDates
        .where((value) => value != date)
        .toList(growable: false);

    _json = current
        .copyWith(unavailableDates: nextDates)
        .toMap();

    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }
}
