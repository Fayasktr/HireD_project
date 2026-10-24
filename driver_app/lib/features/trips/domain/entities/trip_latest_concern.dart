import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';

/// Snapshot of the trip's most recent concern from the trips list API.
class TripLatestConcern {
  const TripLatestConcern({
    required this.id,
    required this.type,
    required this.reason,
    required this.description,
    required this.status,
    required this.createdAt,
    this.remark,
  });

  final String id;
  final ConcernType type;
  final String reason;
  final String description;
  final ConcernStatus status;
  final DateTime createdAt;
  final String? remark;

  bool get isPendingReview => status == ConcernStatus.pendingReview;
  bool get isApproved => status == ConcernStatus.approved;
  bool get isRejected => status == ConcernStatus.rejected;

  /// Optimistic placeholder after a successful submit before the list reloads.
  factory TripLatestConcern.pendingReview({
    ConcernType type = ConcernType.preTrip,
    String reason = 'OTHER',
  }) {
    return TripLatestConcern(
      id: '',
      type: type,
      reason: reason,
      description: '',
      status: ConcernStatus.pendingReview,
      createdAt: DateTime.now().toUtc(),
    );
  }

  factory TripLatestConcern.fromConcern(Concern concern) {
    return TripLatestConcern(
      id: concern.id,
      type: concern.type,
      reason: concern.reason,
      description: concern.description,
      status: concern.status,
      createdAt: concern.createdAt,
      remark: concern.remark,
    );
  }
}
