import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for trip management remote operations.
abstract class TripRepository {
  /// Trips visible to the authenticated driver (Assigned + Ongoing only).
  Future<Either<Failure, List<Trip>>> getDriverTrips();

  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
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

  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  });

  Future<Either<Failure, CloseTripResult>> verifyTripOtp({
    required String tripId,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
  });
}
