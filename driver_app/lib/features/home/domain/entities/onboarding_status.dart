import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';

/// Full payload of `GET /driver-onboarding/status`.
class OnboardingStatus {
  const OnboardingStatus({
    required this.driverId,
    required this.status,
    required this.nextStep,
    required this.documents,
    this.location,
    this.vehicle,
  });

  final String driverId;
  final OnboardingDriverStatus status;
  final String? nextStep;
  final OperatingLocation? location;
  final VehicleDetails? vehicle;
  final List<DocumentChecklistItem> documents;

  bool get hasRejectedDocuments => documents.any(
        (d) => d.status == DocumentChecklistStatus.rejected,
      );

  bool get documentsSubmitted => documents.every(
        (d) =>
            d.status != DocumentChecklistStatus.missing &&
            d.status != DocumentChecklistStatus.pendingUpload,
      );
}
