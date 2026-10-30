import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';

/// Remote API for trip management.
abstract class TripRemoteDataSource {
  Future<List<Trip>> fetchDriverTrips();

  Future<Trip> startTrip({
    required String tripId,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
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
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  });

  Future<CloseTripResult> verifyTripOtp({
    required String tripId,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
  });
}
