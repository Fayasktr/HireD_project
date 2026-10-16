import 'package:driver_app/features/concern/data/datasource/concern_remote_datasource.dart';
import 'package:driver_app/features/concern/data/repository/concern_repository_impl.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:driver_app/features/concern/domain/services/concern_location_service.dart';
import 'package:driver_app/features/concern/domain/usecases/create_concern.dart';
import 'package:driver_app/features/concern/domain/usecases/create_emergency_concern.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_by_id.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_history.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';

/// Composition root for the Concern feature.
class ConcernInjector {
  ConcernInjector._();

  static ConcernRemoteDataSource? _remote;
  static ConcernRepository? _repository;
  static ConcernLocationService? _locationService;

  static void configure({
    ConcernRemoteDataSource? remoteDataSource,
    ConcernLocationService? locationService,
  }) {
    reset();
    if (remoteDataSource != null) {
      _remote = remoteDataSource;
    }
    if (locationService != null) {
      _locationService = locationService;
    }
  }

  static ConcernRemoteDataSource remoteDataSource() {
    return _remote ??= ConcernRemoteDataSourceImpl(
      tokens: OnboardingInjector.createTokenManager(),
      client: OnboardingInjector.createApiClient(),
    );
  }

  static ConcernRepository repository() {
    return _repository ??= ConcernRepositoryImpl(remoteDataSource());
  }

  static ConcernLocationService locationService() {
    return _locationService ??= DeviceConcernLocationService();
  }

  static CreateConcernUseCase createConcernUseCase() =>
      CreateConcernUseCase(repository());

  static CreateEmergencyConcernUseCase createEmergencyConcernUseCase() =>
      CreateEmergencyConcernUseCase(
        repository(),
        locationService: locationService(),
      );

  static GetConcernHistoryUseCase getConcernHistoryUseCase() =>
      GetConcernHistoryUseCase(repository());

  static GetConcernByIdUseCase getConcernByIdUseCase() =>
      GetConcernByIdUseCase(repository());

  static ConcernFormController formController({
    required Trip trip,
    required ConcernType type,
  }) {
    return ConcernFormController(
      trip: trip,
      type: type,
      createConcern: createConcernUseCase(),
      createEmergency: createEmergencyConcernUseCase(),
    );
  }

  static void reset() {
    _remote = null;
    _repository = null;
    _locationService = null;
  }
}
