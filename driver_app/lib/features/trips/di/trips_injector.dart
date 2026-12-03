import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource_impl.dart';
import 'package:driver_app/features/trips/data/repositories/trip_repository_impl.dart';
import 'package:driver_app/features/trips/data/services/geolocator_trip_device_location.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/confirm_zero_expenses_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_closure_otp_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_trip_evidence_upload_url_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/save_trip_checklist_item_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_closure_evidence_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_trip_otp_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_push_event_store.dart';

/// Composition root for trip management (wires domain ports to data impls).
class TripsInjector {
  TripsInjector._();

  static TripRemoteDataSource? _remote;
  static TripRepository? _repository;
  static TripActionsController? _actions;
  static TripDeviceLocation? _deviceLocation;
  static TripPushEventStore? _tripPushEvents;

  /// Allows tests / bootstrap to swap the remote (DIP).
  static void configure({
    TripRemoteDataSource? remoteDataSource,
    TripDeviceLocation? deviceLocation,
  }) {
    reset();
    if (remoteDataSource != null) {
      _remote = remoteDataSource;
    }
    if (deviceLocation != null) {
      _deviceLocation = deviceLocation;
    }
  }

  /// Live backend remote.
  static TripRemoteDataSource remoteDataSource() {
    return _remote ??= TripRemoteDataSourceImpl(
      tokens: OnboardingInjector.createTokenManager(),
      client: OnboardingInjector.createApiClient(),
    );
  }

  static TripRepository repository() {
    return _repository ??= TripRepositoryImpl(remoteDataSource());
  }

  static TripDeviceLocation deviceLocation() {
    return _deviceLocation ??= GeolocatorTripDeviceLocation();
  }

  static GetDriverTripsUseCase getDriverTripsUseCase() {
    return GetDriverTripsUseCase(repository());
  }

  static StartTripUseCase startTripUseCase() => StartTripUseCase(repository());

  static UploadStartSelfieUseCase uploadStartSelfieUseCase() =>
      UploadStartSelfieUseCase(repository());

  static CloseTripUseCase closeTripUseCase() => CloseTripUseCase(repository());

  static SubmitDiscrepancyExplanationUseCase
      submitDiscrepancyExplanationUseCase() =>
          SubmitDiscrepancyExplanationUseCase(repository());

  static VerifyTripOtpUseCase verifyTripOtpUseCase() =>
      VerifyTripOtpUseCase(repository());

  static RequestTripEvidenceUploadUrlUseCase
      requestTripEvidenceUploadUrlUseCase() =>
          RequestTripEvidenceUploadUrlUseCase(repository());

  static AddTripExpenseUseCase addTripExpenseUseCase() =>
      AddTripExpenseUseCase(repository());

  static ConfirmZeroExpensesUseCase confirmZeroExpensesUseCase() =>
      ConfirmZeroExpensesUseCase(repository());

  static VerifyCloseSelfieUseCase verifyCloseSelfieUseCase() =>
      VerifyCloseSelfieUseCase(repository());

  static SubmitClosureEvidenceUseCase submitClosureEvidenceUseCase() =>
      SubmitClosureEvidenceUseCase(repository());

  static RequestClosureOtpUseCase requestClosureOtpUseCase() =>
      RequestClosureOtpUseCase(repository());

  static SaveTripChecklistItemUseCase saveTripChecklistItemUseCase() =>
      SaveTripChecklistItemUseCase(repository());

  static TripListController tripListController() {
    return TripListController(getDriverTripsUseCase());
  }

  static TripActionsController tripActionsController() {
    return _actions ??= TripActionsController(
      startTripUseCase: startTripUseCase(),
      uploadStartSelfieUseCase: uploadStartSelfieUseCase(),
      addExpenseUseCase: addTripExpenseUseCase(),
      confirmZeroExpensesUseCase: confirmZeroExpensesUseCase(),
      verifyCloseSelfieUseCase: verifyCloseSelfieUseCase(),
      submitClosureEvidenceUseCase: submitClosureEvidenceUseCase(),
      requestClosureOtpUseCase: requestClosureOtpUseCase(),
      saveTripChecklistItemUseCase: saveTripChecklistItemUseCase(),
      closeTripUseCase: closeTripUseCase(),
      submitDiscrepancyExplanationUseCase:
          submitDiscrepancyExplanationUseCase(),
    );
  }

  static TripPushEventStore tripPushEventStore() {
    return _tripPushEvents ??= TripPushEventStore();
  }

  /// Resets singletons (tests / hot restart).
  static void reset() {
    _remote = null;
    _repository = null;
    _actions = null;
    _deviceLocation = null;
    _tripPushEvents = null;
  }
}
