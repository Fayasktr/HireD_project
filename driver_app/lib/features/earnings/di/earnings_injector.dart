import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/data/repositories/wallet_repository_impl.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';

/// Builds the object graph for the earnings / wallet feature.
class EarningsInjector {
  EarningsInjector._();

  static WalletRemoteDataSource createRemoteDataSource() =>
      WalletRemoteDataSourceImpl(client: OnboardingInjector.createApiClient());

  static WalletSessionReader createSessionReader() =>
      TokenManagerWalletSessionReader(OnboardingInjector.createTokenManager());

  static WalletRepository createRepository() => WalletRepositoryImpl(
    remote: createRemoteDataSource(),
    session: createSessionReader(),
  );

  static LoadDriverWalletUseCase createLoadWalletUseCase() =>
      LoadDriverWalletUseCase(createRepository());

  static WalletController createWalletController() =>
      WalletController(createLoadWalletUseCase());
}
