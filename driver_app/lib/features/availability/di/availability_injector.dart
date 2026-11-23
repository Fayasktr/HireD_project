import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/repositories/availability_repository_impl.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:flutter/foundation.dart';

/// Builds Availability graph for the tab.
class AvailabilityInjector {
  AvailabilityInjector._();

  static AvailabilityRemoteDataSource? _remote;
  static AvailabilityRepository? _repository;
  static AvailabilityActionStore? _actionStore;

  static AvailabilityRemoteDataSource remoteDataSource() {
    return _remote ??= AvailabilityRemoteDataSourceImpl(
      client: OnboardingInjector.createApiClient(),
    );
  }

  static AvailabilityRepository repository() {
    return _repository ??= AvailabilityRepositoryImpl(
      remoteDataSource(),
      OnboardingInjector.createTokenManager(),
    );
  }

  static AvailabilityActionStore actionStore() {
    return _actionStore ??= AvailabilityActionStore();
  }

  static AvailabilityController controller({
    DateTime Function()? now,
  }) {
    final repo = repository();
    return AvailabilityController(
      getAvailability: GetAvailabilityUseCase(repo),
      confirmAvailability: ConfirmAvailabilityUseCase(repo),
      submitLeaveRequest: SubmitLeaveRequestUseCase(repo),
      now: now ?? DateTime.now,
      actionStore: actionStore(),
    );
  }

  @visibleForTesting
  static void reset() {
    _remote = null;
    _repository = null;
    // Drop the cached store; do not call AvailabilityActionStore.reset()
    // (it is @visibleForTesting and only for in-test instance reuse).
    _actionStore = null;
  }
}
