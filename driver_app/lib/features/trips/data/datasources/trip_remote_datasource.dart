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

/// Remote API for trip management.
abstract class TripRemoteDataSource {
  Future<List<Trip>> fetchDriverTrips();

  Future<Trip> startTrip({
    required String tripId,
    required StartTripRequest request,
  });

  /// Saves one OTHER_WORKS checklist answer; returns the full saved list.
  Future<List<CustomChecklistItemCompletion>> saveChecklistItem({
    required String tripId,
    required SaveTripChecklistItemRequest request,
  });

  /// Upload start selfie to S3; returns `trip-start-selfies/...` object key.
  Future<String> uploadStartSelfie({
    required String tripId,
    required String localPath,
  });

  Future<TripEvidenceUploadUrl> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  });

  /// Upload a local evidence image (odometer / vehicle) to storage.
  ///
  /// Returns the S3 object key. Used by the offline evidence retry queue.
  Future<String> uploadLocalEvidenceFile({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String localPath,
  });

  Future<void> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  });

  Future<void> confirmZeroExpenses({
    required String tripId,
  });

  /// Upload close selfie to S3 and verify it before OTP close.
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  });

  Future<void> submitClosureEvidence({
    required String tripId,
    required CloseTripRequest request,
  });

  Future<ClosureOtpDispatchResult> requestClosureOtp({
    required String tripId,
  });

  Future<CloseTripResult> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  });

  Future<DiscrepancyExplanationResult> submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  });
}
