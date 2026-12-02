import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for trip management remote operations.
abstract class TripRepository {
  /// Trips visible to the authenticated driver (Assigned + Ongoing only).
  Future<Either<Failure, List<Trip>>> getDriverTrips();

  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required StartTripRequest request,
  });

  /// Saves one OTHER_WORKS checklist answer; returns the full saved list.
  Future<Either<Failure, List<CustomChecklistItemCompletion>>>
      saveChecklistItem({
    required String tripId,
    required SaveTripChecklistItemRequest request,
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

  /// Persists explicit zero-expense confirmation so closure evidence unlocks.
  Future<Either<Failure, Unit>> confirmZeroExpenses({
    required String tripId,
  });

  /// Legacy Phase 1 close selfie — unused by Phase 2 close flow.
  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  });

  /// Persists complete closure evidence set before OTP/final close.
  Future<Either<Failure, Unit>> submitClosureEvidence({
    required String tripId,
    required CloseTripRequest request,
  });

  /// Queues the signed OTP email after closure evidence is saved.
  Future<Either<Failure, ClosureOtpDispatchResult>> requestClosureOtp({
    required String tripId,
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
