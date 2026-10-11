import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:fpdart/fpdart.dart';

abstract class OnboardingStatusRepository {
  Future<Either<Failure, OnboardingStatus>> getStatus();
}
