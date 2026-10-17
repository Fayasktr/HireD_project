import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';

/// Outbound payload for `POST /api/v1/driver/trips/:tripId/concerns`.
class ConcernRequestDto {
  const ConcernRequestDto({
    required this.type,
    required this.reason,
    required this.description,
    this.location,
  });

  final ConcernType type;
  final String reason;
  final String description;
  final ConcernLocation? location;

  Map<String, dynamic> toJson() {
    return {
      'type': type.apiValue,
      'reason': reason,
      'description': description,
      if (location != null)
        'location': {
          'latitude': location!.latitude,
          'longitude': location!.longitude,
        },
    };
  }
}
