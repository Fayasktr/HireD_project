import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/data/datasource/concern_remote_datasource.dart';
import 'package:driver_app/features/concern/data/dto/concern_request_dto.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Maps [ConcernRemoteDataSource] calls to [Either] failures.
class ConcernRepositoryImpl implements ConcernRepository {
  ConcernRepositoryImpl(this._remote);

  final ConcernRemoteDataSource _remote;

  Future<Either<Failure, T>> _guard<T>(Future<T> Function() run) async {
    try {
      return Right(await run());
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on Exception catch (e) {
      final message = e.toString().toLowerCase();
      if (message.contains('unauthorized')) {
        return Left(UnauthorizedFailure(e.toString()));
      }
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
  Future<Either<Failure, CreateConcernResult>> createConcern({
    required String tripId,
    required ConcernType type,
    required String reason,
    required String description,
    ConcernLocation? location,
  }) {
    return _guard(() async {
      final response = await _remote.createConcern(
        tripId: tripId,
        request: ConcernRequestDto(
          type: type,
          reason: reason,
          description: description,
          location: location,
        ),
      );
      return response.toDomain();
    });
  }

  @override
  Future<Either<Failure, List<Concern>>> getConcernHistory({
    String? tripId,
    ConcernType? type,
  }) {
    return _guard(() async {
      final items = await _remote.fetchConcernHistory(
        tripId: tripId,
        type: type,
      );
      return items.map((e) => e.toDomain()).toList(growable: false);
    });
  }

  @override
  Future<Either<Failure, Concern>> getConcernById(String concernId) {
    return _guard(() async {
      final item = await _remote.fetchConcernById(concernId);
      return item.toDomain();
    });
  }
}
