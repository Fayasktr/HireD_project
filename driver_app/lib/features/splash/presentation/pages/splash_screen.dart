import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/data/repositories/onboarding_status_repository_impl.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/splash/domain/usecases/resolve_startup_destination_usecase.dart';
import 'package:driver_app/features/splash/presentation/navigation/startup_destination_page.dart';
import 'package:flutter/material.dart';

/// Cold-start gate: restores session and routes into auth / onboarding / home.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrap());
  }

  Future<void> _bootstrap() async {
    final local = OnboardingInjector.createLocalDataSource();
    final resolve = ResolveStartupDestinationUseCase(
      local: local,
      getOnboardingStatus: GetOnboardingStatusUseCase(
        OnboardingStatusRepositoryImpl(
          remote: OnboardingRemoteDataSourceImpl(),
          local: local,
        ),
      ),
    );

    final destination = await resolve();
    if (!mounted) return;

    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => pageForStartupDestination(destination),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'HireD',
              style: AppTextStyles.displayMedium(color: AppColors.primary),
            ),
            const SizedBox(height: AppDimensions.space24),
            const SizedBox(
              width: 28,
              height: 28,
              child: CircularProgressIndicator(strokeWidth: 2.5),
            ),
          ],
        ),
      ),
    );
  }
}
