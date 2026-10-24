import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/online_status/data/datasources/online_status_remote_datasource.dart';
import 'package:driver_app/features/online_status/data/repositories/online_status_repository_impl.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:driver_app/features/online_status/domain/usecases/get_online_status_usecase.dart';
import 'package:driver_app/features/online_status/domain/usecases/update_online_status_usecase.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:flutter/foundation.dart';

/// Builds the online-status object graph for the Trips header toggle.
class OnlineStatusInjector {
  OnlineStatusInjector._();

  static OnlineStatusRemoteDataSource? _remote;
  static OnlineStatusRepository? _repository;

  static OnlineStatusRemoteDataSource remoteDataSource() {
    return _remote ??= OnlineStatusRemoteDataSourceImpl(
      client: OnboardingInjector.createApiClient(),
    );
  }

  static OnlineStatusRepository repository() {
    return _repository ??= OnlineStatusRepositoryImpl(
      remote: remoteDataSource(),
      tokens: OnboardingInjector.createTokenManager(),
    );
  }

  static OnlineStatusController controller() {
    final repo = repository();
    return OnlineStatusController(
      getOnlineStatus: GetOnlineStatusUseCase(repo),
      updateOnlineStatus: UpdateOnlineStatusUseCase(repo),
    );
  }

  @visibleForTesting
  static void reset() {
    _remote = null;
    _repository = null;
  }
}
