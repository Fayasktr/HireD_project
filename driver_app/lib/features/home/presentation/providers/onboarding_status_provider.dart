import 'package:driver_app/features/home/data/repositories/onboarding_status_repository_impl.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final getOnboardingStatusUseCaseProvider =
    Provider<GetOnboardingStatusUseCase>((ref) {
  final repository = OnboardingStatusRepositoryImpl(
    remote: OnboardingRemoteDataSourceImpl(),
    local: OnboardingInjector.createLocalDataSource(),
  );
  return GetOnboardingStatusUseCase(repository);
});

final onboardingStatusProvider =
    AsyncNotifierProvider<OnboardingStatusNotifier, OnboardingStatus>(
  OnboardingStatusNotifier.new,
);

class OnboardingStatusNotifier extends AsyncNotifier<OnboardingStatus> {
  @override
  Future<OnboardingStatus> build() => _fetch();

  Future<OnboardingStatus> _fetch() async {
    final result = await ref.read(getOnboardingStatusUseCaseProvider)();
    return result.fold(
      (failure) => throw Exception(failure.message),
      (status) => status,
    );
  }

  Future<void> refresh() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(_fetch);
  }
}
