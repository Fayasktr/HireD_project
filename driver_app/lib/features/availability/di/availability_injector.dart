import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/repositories/availability_repository_impl.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/remove_unavailable_date_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:flutter/foundation.dart';

/// Builds Availability graph for the tab. Swap the remote when HTTP exists.
class AvailabilityInjector {
  AvailabilityInjector._();

  static AvailabilityRemoteDataSource? _remote;
  static AvailabilityRepository? _repository;

  static AvailabilityRemoteDataSource remoteDataSource() {
    return _remote ??= InMemoryAvailabilityRemoteDataSource();
  }

  static AvailabilityRepository repository() {
    return _repository ??= AvailabilityRepositoryImpl(remoteDataSource());
  }

  static AvailabilityController controller({
    DateTime Function()? now,
  }) {
    final repo = repository();
    return AvailabilityController(
      getAvailability: GetAvailabilityUseCase(repo),
      saveAvailability: SaveAvailabilityUseCase(repo),
      removeUnavailableDate: RemoveUnavailableDateUseCase(repo),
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
