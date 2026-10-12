import 'package:driver_app/features/trips/data/datasources/dummy_trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/repositories/trip_repository_impl.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_trip_otp_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';

/// Composition root for trip management (wires domain ports to data impls).
class TripsInjector {
  TripsInjector._();

  /// Default driver id for Phase 3 dummy remote until auth session supplies one.
  static const String defaultDriverId = 'driver-1';

  static TripRemoteDataSource? _remote;
  static TripRepository? _repository;
  static TripActionsController? _actions;

  /// Allows tests / bootstrap to swap the remote (DIP).
  static void configure({TripRemoteDataSource? remoteDataSource}) {
    reset();
    if (remoteDataSource != null) {
      _remote = remoteDataSource;
    }
  }

  static TripRemoteDataSource remoteDataSource() {
    return _remote ??= DummyTripRemoteDataSource();
  }

  static TripRepository repository() {
    return _repository ??= TripRepositoryImpl(remoteDataSource());
  }

  static GetDriverTripsUseCase getDriverTripsUseCase({
    String currentDriverId = defaultDriverId,
  }) {
    return GetDriverTripsUseCase(
      repository(),
      currentDriverId: currentDriverId,
    );
  }

  static StartTripUseCase startTripUseCase() => StartTripUseCase(repository());

  static AddTripExpenseUseCase addTripExpenseUseCase() =>
      AddTripExpenseUseCase(repository());

  static RaiseConcernUseCase raiseConcernUseCase() =>
      RaiseConcernUseCase(repository());

  static ReportEmergencyUseCase reportEmergencyUseCase() =>
      ReportEmergencyUseCase(repository());

  static VerifyTripOtpUseCase verifyTripOtpUseCase() =>
      VerifyTripOtpUseCase(repository());

  static TripListController tripListController({
    String currentDriverId = defaultDriverId,
  }) {
    return TripListController(
      getDriverTripsUseCase(currentDriverId: currentDriverId),
    );
  }

  static TripActionsController tripActionsController({
    String currentDriverId = defaultDriverId,
  }) {
    return _actions ??= TripActionsController(
      startTripUseCase: startTripUseCase(),
      addExpenseUseCase: addTripExpenseUseCase(),
      raiseConcernUseCase: raiseConcernUseCase(),
      reportEmergencyUseCase: reportEmergencyUseCase(),
      verifyTripOtpUseCase: verifyTripOtpUseCase(),
      currentDriverId: currentDriverId,
    );
  }

  /// Resets singletons (tests / hot restart).
  static void reset() {
    _remote = null;
    _repository = null;
    _actions = null;
  }
}
