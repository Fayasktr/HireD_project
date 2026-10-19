import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/entities/register_result.dart';
import 'package:driver_app/features/authentication/domain/entities/reset_password_result.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// [AuthRepository] implementation backed by [AuthRemoteDataSource].
class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl(this._remoteDataSource);

  final AuthRemoteDataSource _remoteDataSource;

  @override
  Future<Either<Failure, RegisterResult>> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  }) async {
    try {
      final result = await _remoteDataSource.register(
        name: name,
        email: email,
        phone: phone,
        password: password,
        otp: otp,
      );
      if (!result.success) {
        return Left(ServerFailure(result.message));
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, LoginResult>> login({
    required String email,
    required String password,
  }) async {
    try {
      final result = await _remoteDataSource.login(
        email: email,
        password: password,
      );
      if (!result.success) {
        return Left(ServerFailure(result.message));
      }
      if (result.accessToken.isEmpty || result.refreshToken.isEmpty) {
        return const Left(ServerFailure('Login response missing tokens'));
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, Unit>> logout({required String refreshToken}) async {
    try {
      await _remoteDataSource.logout(refreshToken: refreshToken);
      return const Right(unit);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, OtpResult>> sendOtp(String phone) async {
    try {
      final result = await _remoteDataSource.sendOtp(phone);
      if (!result.success) {
        return Left(ServerFailure(result.message));
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, VerifyOtpResult>> verifyOtp({
    required String phone,
    required String otp,
  }) async {
    try {
      final result = await _remoteDataSource.verifyOtp(
        phone: phone,
        otp: otp,
      );
      if (!result.success || !result.verified) {
        return Left(
          ServerFailure(
            result.message.isNotEmpty
                ? result.message
                : 'Invalid or expired phone OTP',
          ),
        );
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, OtpResult>> sendForgotPasswordOtp(String phone) async {
    try {
      final result = await _remoteDataSource.sendForgotPasswordOtp(phone);
      if (!result.success) {
        return Left(ServerFailure(result.message));
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, VerifyOtpResult>> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  }) async {
    try {
      final result = await _remoteDataSource.verifyForgotPasswordOtp(
        phone: phone,
        otp: otp,
      );
      if (!result.success || !result.verified) {
        return Left(
          ServerFailure(
            result.message.isNotEmpty
                ? result.message
                : 'Invalid or expired phone OTP',
          ),
        );
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  @override
  Future<Either<Failure, ResetPasswordResult>> resetPassword({
    required String phone,
    required String otp,
    required String newPassword,
  }) async {
    try {
      final result = await _remoteDataSource.resetPassword(
        phone: phone,
        otp: otp,
        newPassword: newPassword,
      );
      if (!result.success) {
        return Left(ServerFailure(result.message));
      }
      return Right(result);
    } on ServerException catch (e) {
      return Left(ServerFailure(e.message));
    } on NetworkException catch (e) {
      return Left(NetworkFailure(e.message));
    } catch (_) {
      return const Left(ServerFailure());
    }
  }
}
