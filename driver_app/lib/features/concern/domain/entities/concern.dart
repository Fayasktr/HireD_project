import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';

/// A driver-reported issue tied to a single trip.
class Concern {
  const Concern({
    required this.id,
    required this.tripId,
    required this.type,
    required this.reason,
    required this.description,
    required this.status,
    required this.createdAt,
    this.remark,
    this.location,
  });

  final String id;
  final String tripId;
  final ConcernType type;
  final String reason;
  final String description;
  final ConcernStatus status;
  final DateTime createdAt;

  /// Ops review note. Null until reviewed; read-only for drivers.
  final String? remark;
  final ConcernLocation? location;
}
