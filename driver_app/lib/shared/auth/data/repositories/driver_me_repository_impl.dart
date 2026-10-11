import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/shared/auth/data/datasources/driver_me_remote_datasource.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/domain/repositories/driver_me_repository.dart';
import 'package:fpdart/fpdart.dart';

class DriverMeRepositoryImpl implements DriverMeRepository {
  const DriverMeRepositoryImpl({
    required this._remote,
    required this._tokens,
  });

  final DriverMeRemoteDataSource _remote;
  final TokenManager _tokens;

  @override
  Future<Either<Failure, AuthenticatedDriver>> getMe() async {
    try {
      final accessToken = await _tokens.readAccessToken();
      if (accessToken == null || accessToken.isEmpty) {
        return const Left(
          UnauthorizedFailure('Session missing. Please sign in again'),
        );
      }
      final model = await _remote.getMe(accessToken: accessToken);
      if (model.isActive) {
        await _tokens.clearOnboardingToken();
      }
      return Right(model);
    } on UnauthorizedException catch (e) {
      return Left(UnauthorizedFailure(e.message));
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }
}
