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

/// Remote API for trip management.
abstract class TripRemoteDataSource {
  Future<List<Trip>> fetchDriverTrips();

  Future<Trip> startTrip({
    required String tripId,
    required StartTripRequest request,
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

  Future<void> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  });

  Future<void> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  });

  Future<void> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  });

  /// Upload close selfie to S3 and verify it before OTP close.
  ///
  /// Legacy — Phase 1+ close drops mandatory selfie; kept for presentation bridge.
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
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
