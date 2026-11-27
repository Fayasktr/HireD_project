import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for trip management remote operations.
abstract class TripRepository {
  /// Trips visible to the authenticated driver (Assigned + Ongoing only).
  Future<Either<Failure, List<Trip>>> getDriverTrips();

  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required StartTripRequest request,
  });

  /// Upload start selfie immediately; returns S3 object key.
  Future<Either<Failure, String>> uploadStartSelfie({
    required String tripId,
    required String localPath,
  });

  Future<Either<Failure, TripEvidenceUploadUrl>> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  });

  Future<Either<Failure, Unit>> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  });

  Future<Either<Failure, Unit>> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  });

  Future<Either<Failure, Unit>> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  });

  /// Legacy Phase 1 close selfie — unused by Phase 2 close flow.
  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  });

  Future<Either<Failure, CloseTripResult>> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  });

  /// Step 2 after close when `explanationRequired` is true.
  Future<Either<Failure, DiscrepancyExplanationResult>>
      submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  });
}
