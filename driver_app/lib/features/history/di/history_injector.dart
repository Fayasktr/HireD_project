import 'package:driver_app/core/network/refreshing_http_client.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/history/data/datasources/trip_history_remote_data_source.dart';
import 'package:driver_app/features/history/data/repositories/fake_trip_history_repository.dart';
import 'package:driver_app/features/history/data/repositories/trip_history_repository_impl.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:http/http.dart' as http;

/// Builds the object graph for the Trip History feature.
///
/// Defaults to [FakeTripHistoryRepository] (mock server) until the live API
/// is ready — set [useFakeRepository] to false to use [createLiveRepository].
class HistoryInjector {
  HistoryInjector._();

  static final SecureStorageService _storage = SecureStorageService();
  static final TokenManager _tokens = TokenManager(_storage);
  static http.Client? _apiClient;
  static TripHistoryRepository? _repository;

  /// When true (default), use the mock [FakeTripHistoryRepository].
  static bool useFakeRepository = true;

  static TokenManager createTokenManager() => _tokens;

  /// Shared API client with 401 → refresh → retry.
  static http.Client createApiClient() {
    return _apiClient ??= RefreshingHttpClient(tokens: _tokens);
  }

  static TripHistoryRemoteDataSource createRemoteDataSource() =>
      TripHistoryRemoteDataSourceImpl(client: createApiClient());

  static TripHistoryRepository createLiveRepository() {
    return TripHistoryRepositoryImpl(
      remote: createRemoteDataSource(),
      tokens: _tokens,
    );
  }

  static TripHistoryRepository createFakeRepository() =>
      const FakeTripHistoryRepository();

  static TripHistoryRepository createRepository() {
    return _repository ??=
        useFakeRepository ? createFakeRepository() : createLiveRepository();
  }

  /// Clears cached repository (e.g. after toggling [useFakeRepository]).
  static void reset() {
    _repository = null;
  }

  static GetTripHistory createGetTripHistory() =>
      GetTripHistory(createRepository());

  static GetTripHistoryDetails createGetTripHistoryDetails() =>
      GetTripHistoryDetails(createRepository());

  static ObserveTripHistoryChanges createObserveTripHistoryChanges() =>
      ObserveTripHistoryChanges(createRepository());
}
