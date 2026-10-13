import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/repositories/onboarding_status_repository.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:fpdart/fpdart.dart';

class OnboardingStatusRepositoryImpl implements OnboardingStatusRepository {
  const OnboardingStatusRepositoryImpl({
    required this._remote,
    required this._local,
  });

  final OnboardingRemoteDataSource _remote;
  final OnboardingLocalDataSource _local;

  @override
  Future<Either<Failure, OnboardingStatus>> getStatus() async {
    try {
      // Prefer onboarding token while pending; access token after approval.
      final token = await _local.tokens.readBearerForOnboardingApi();
      if (token == null || token.isEmpty) {
        return const Left(
          UnauthorizedFailure(
            'Session missing. Please sign in again',
          ),
        );
      }
      final model = await _remote.getOnboardingStatus(token: token);
      final entity = model.entity;
      await _local.syncFromOnboardingStatus(entity);
      return Right(entity);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ConflictException catch (e) {
      return Left(ConflictFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }
}
