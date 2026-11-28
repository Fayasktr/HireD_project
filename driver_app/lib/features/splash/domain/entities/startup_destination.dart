import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// Where splash should navigate after session checks.
sealed class StartupDestination {
  const StartupDestination();
}

/// No active session — show sign-in (entry to auth).
class GoToSignUp extends StartupDestination {
  const GoToSignUp();
}

/// Mandatory onboarding selfie — resume when [didProfileUpdated] is false.
class GoToProfilePicture extends StartupDestination {
  const GoToProfilePicture();
}

/// Residential address step — after profile photo, before vehicle.
class GoToAddressDetails extends StartupDestination {
  const GoToAddressDetails();
}

class GoToVehicleDetails extends StartupDestination {
  const GoToVehicleDetails();
}

class GoToOperatingLocation extends StartupDestination {
  const GoToOperatingLocation();
}

/// Resume document upload at [initialType], or consent if [openConsent].
class GoToDocumentOnboarding extends StartupDestination {
  const GoToDocumentOnboarding({
    this.initialType,
    this.openConsent = false,
  });

  final DocumentType? initialType;
  final bool openConsent;
}

/// Final onboarding step — passbook + payout account.
class GoToBankDetails extends StartupDestination {
  const GoToBankDetails();
}

class GoToHome extends StartupDestination {
  const GoToHome();
}
