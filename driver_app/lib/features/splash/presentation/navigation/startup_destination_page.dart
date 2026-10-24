import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_onboarding_flow.dart';
import 'package:driver_app/features/onboardings/presentation/pages/operating_location_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/profile_picture_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';
import 'package:driver_app/main_shell_screen.dart';
import 'package:flutter/material.dart';

/// Maps a [StartupDestination] to the root screen widget.
Widget pageForStartupDestination(StartupDestination destination) {
  return switch (destination) {
    GoToSignUp() => const SignInScreen(),
    GoToProfilePicture() => const ProfilePictureScreen(),
    GoToVehicleDetails() => const VehicleDetailsScreen(),
    GoToOperatingLocation() => const OperatingLocationScreen(),
    GoToDocumentOnboarding(:final initialType, :final openConsent) =>
      DocumentOnboardingFlow(
        initialType: initialType,
        openConsent: openConsent,
      ),
    GoToBankDetails() => const BankDetailsScreen(),
    GoToHome() => const MainShellScreen(),
  };
}
