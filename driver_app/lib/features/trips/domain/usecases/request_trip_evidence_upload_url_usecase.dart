import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Requests a presigned URL for a single evidence photo upload.
class RequestTripEvidenceUploadUrlUseCase {
  RequestTripEvidenceUploadUrlUseCase(this._repository);

  final TripRepository _repository;

  Future<Either<Failure, TripEvidenceUploadUrl>> call({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) {
    if (!TripEvidenceType.allowedContentTypes.contains(contentType)) {
      return Future.value(
        const Left(
          ValidationFailure('contentType must be image/jpeg, png, or webp'),
        ),
      );
    }
    return _repository.requestEvidenceUploadUrl(
      tripId: tripId,
      evidenceType: evidenceType,
      contentType: contentType,
    );
  }
}
