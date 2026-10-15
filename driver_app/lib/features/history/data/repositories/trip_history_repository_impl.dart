import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/history/data/datasources/trip_history_remote_data_source.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:fpdart/fpdart.dart';

class TripHistoryRepositoryImpl implements TripHistoryRepository {
  const TripHistoryRepositoryImpl({
    required this.remote,
    required this.tokens,
  });

  final TripHistoryRemoteDataSource remote;
  final TokenManager tokens;

  @override
  Future<Either<Failure, HistoryPage>> getHistory({
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  }) async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getHistory(
        accessToken: accessToken,
        filter: filter,
        period: period,
        cursor: cursor,
        limit: limit,
      );
      return Right(model.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, HistoryTripDetails>> getTripDetails(
    String tripId,
  ) async {
    try {
      final accessToken = await _requireAccessToken();
      final model = await remote.getDetails(
        accessToken: accessToken,
        tripId: tripId,
      );
      return Right(model.toEntity());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on NotFoundException catch (e) {
      return Left(NotFoundFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Stream<void> observeHistoryChanges() => const Stream.empty();

  Future<String> _requireAccessToken() async {
    final token = await tokens.readAccessToken();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException(
        'Session missing. Please sign in again',
      );
    }
    return token;
  }
}
