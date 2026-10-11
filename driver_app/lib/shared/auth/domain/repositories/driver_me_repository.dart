import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:fpdart/fpdart.dart';

abstract class DriverMeRepository {
  Future<Either<Failure, AuthenticatedDriver>> getMe();
}
