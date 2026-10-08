import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';

/// [AuthRepository] implementation backed by [AuthRemoteDataSource].
class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl(this._remoteDataSource);

  final AuthRemoteDataSource _remoteDataSource;

  @override
  Future<({Failure? failure, OtpResult? result})> sendOtp(String phone) async {
    try {
      final result = await _remoteDataSource.sendOtp(phone);
      if (!result.success) {
        return (failure: ServerFailure(result.message), result: null);
      }
      return (failure: null, result: result);
    } on ServerException catch (e) {
      return (failure: ServerFailure(e.message), result: null);
    } on NetworkException catch (e) {
      return (failure: NetworkFailure(e.message), result: null);
    } catch (_) {
      return (failure: const ServerFailure(), result: null);
    }
  }

  @override
  Future<({Failure? failure, VerifyOtpResult? result})> verifyOtp({
    required String phone,
    required String otp,
  }) async {
    try {
      final result = await _remoteDataSource.verifyOtp(
        phone: phone,
        otp: otp,
      );
      if (!result.success || !result.verified) {
        return (
          failure: ServerFailure(
            result.message.isNotEmpty
                ? result.message
                : 'Invalid or expired phone OTP',
          ),
          result: null,
        );
      }
      return (failure: null, result: result);
    } on ServerException catch (e) {
      return (failure: ServerFailure(e.message), result: null);
    } on NetworkException catch (e) {
      return (failure: NetworkFailure(e.message), result: null);
    } catch (_) {
      return (failure: const ServerFailure(), result: null);
    }
  }
}
