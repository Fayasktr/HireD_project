import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/repositories/onboarding_status_repository.dart';
import 'package:fpdart/fpdart.dart';

class GetOnboardingStatusUseCase {
  const GetOnboardingStatusUseCase(this._repository);

  final OnboardingStatusRepository _repository;

  Future<Either<Failure, OnboardingStatus>> call() => _repository.getStatus();
}
