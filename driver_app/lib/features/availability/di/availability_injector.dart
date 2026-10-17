import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/repositories/availability_repository_impl.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:flutter/foundation.dart';

/// Builds Availability graph for the tab.
class AvailabilityInjector {
  AvailabilityInjector._();

  static AvailabilityRemoteDataSource? _remote;
  static AvailabilityRepository? _repository;

  static AvailabilityRemoteDataSource remoteDataSource() {
    return _remote ??= AvailabilityRemoteDataSourceImpl(
      client: OnboardingInjector.createApiClient(),
    );
  }

  static AvailabilityRepository repository() {
    return _repository ??= AvailabilityRepositoryImpl(
      remote: remoteDataSource(),
      tokens: OnboardingInjector.createTokenManager(),
    );
  }

  static AvailabilityController controller({
    DateTime Function()? now,
  }) {
    final repo = repository();
    return AvailabilityController(
      getAvailability: GetAvailabilityUseCase(repo),
      saveAvailability: SaveAvailabilityUseCase(repo),
      now: now ?? DateTime.now,
    );
  }

  /// Test helper to reset singletons between runs.
  @visibleForTesting
  static void reset() {
    _remote = null;
    _repository = null;
  }
}
