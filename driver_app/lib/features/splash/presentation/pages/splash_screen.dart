import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';
import 'package:driver_app/features/splash/presentation/navigation/startup_destination_page.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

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
    final destination =
        await AuthInjector.createResolveStartupDestination()();
    if (!mounted) return;

    // Signed-in home uses GET /driver-auth/me — await restore before home.
    if (destination is GoToHome) {
      final authBloc = context.read<AuthUserBloc>();
      final loaded = authBloc.stream.firstWhere(
        (state) => state is AuthUserLoaded || state is AuthUserFailure,
      );
      authBloc.add(const AuthUserRestoreRequested());
      await loaded;
      if (!mounted) return;
    }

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
