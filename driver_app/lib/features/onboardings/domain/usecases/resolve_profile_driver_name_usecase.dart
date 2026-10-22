import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';

/// Resolves the driver display name for the profile-picture avatar initial.
///
/// Prefers a name already known to the client; otherwise reads onboarding status.
class ResolveProfileDriverNameUseCase {
  const ResolveProfileDriverNameUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<String?> call({String? preferredName}) async {
    final preferred = preferredName?.trim();
    if (preferred != null && preferred.isNotEmpty) return preferred;
    return _repository.readDriverName();
  }
}
