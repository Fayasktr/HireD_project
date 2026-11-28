import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/exceptions/trip_remote_exceptions.dart';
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
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Maps [TripRemoteDataSource] calls to [Either] failures.
class TripRepositoryImpl implements TripRepository {
  TripRepositoryImpl(this._remote);

  final TripRemoteDataSource _remote;

  Future<Either<Failure, T>> _guard<T>(Future<T> Function() run) async {
    try {
      return Right(await run());
    } on WrongOtpException catch (e) {
      return Left(ValidationFailure(e.message));
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on UnsupportedError catch (e) {
      return Left(ServerFailure(e.message ?? 'Not implemented'));
    } on Exception catch (e) {
      final message = e.toString().toLowerCase();
      if (message.contains('network') ||
          message.contains('internet') ||
          message.contains('socket')) {
        return const Left(NetworkFailure());
      }
      return Left(ServerFailure(e.toString()));
    } catch (_) {
      return const Left(NetworkFailure());
    }
  }

  @override
  Future<Either<Failure, List<Trip>>> getDriverTrips() {
    return _guard(_remote.fetchDriverTrips);
  }

  @override
  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) {
    return _guard(
      () => _remote.startTrip(tripId: tripId, request: request),
    );
  }

  @override
  Future<Either<Failure, String>> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) {
    return _guard(
      () => _remote.uploadStartSelfie(tripId: tripId, localPath: localPath),
    );
  }

  @override
  Future<Either<Failure, TripEvidenceUploadUrl>> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) {
    return _guard(
      () => _remote.requestEvidenceUploadUrl(
        tripId: tripId,
        evidenceType: evidenceType,
        contentType: contentType,
      ),
    );
  }

  @override
  Future<Either<Failure, Unit>> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) {
    return _guard(() async {
      await _remote.addExpense(
        tripId: tripId,
        type: type,
        amount: amount,
        description: description,
        receiptPath: receiptPath,
      );
      return unit;
    });
  }

  @override
  Future<Either<Failure, Unit>> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  }) {
    return _guard(() async {
      await _remote.raiseConcern(
        tripId: tripId,
        reason: reason,
        description: description,
      );
      return unit;
    });
  }

  @override
  Future<Either<Failure, Unit>> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  }) {
    return _guard(() async {
      await _remote.reportEmergency(
        tripId: tripId,
        category: category,
        location: location,
      );
      return unit;
    });
  }

  @override
  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) {
    return _guard(() async {
      await _remote.verifyCloseSelfie(
        tripId: tripId,
        selfiePath: selfiePath,
      );
      return unit;
    });
  }

  @override
  Future<Either<Failure, CloseTripResult>> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) {
    return _guard(
      () => _remote.closeTrip(tripId: tripId, request: request),
    );
  }

  @override
  Future<Either<Failure, DiscrepancyExplanationResult>>
      submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) {
    return _guard(
      () => _remote.submitDiscrepancyExplanation(
        tripId: tripId,
        driverExplanation: driverExplanation,
      ),
    );
  }
}
