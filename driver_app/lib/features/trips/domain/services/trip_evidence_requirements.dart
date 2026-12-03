import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';

/// Pure matrix of start/close evidence steps for a classified trip.
class TripEvidenceRequirements {
  const TripEvidenceRequirements({
    required this.requiresStartSelfie,
    required this.requiresCloseSelfie,
    required this.requiresStartOdometer,
    required this.requiresVehiclePhotos,
    required this.requiresSecondaryVehiclePhotos,
    required this.requiresHandoverChecklist,
    required this.requiresCustomChecklist,
    required this.requiresCloseOdometer,
    required this.requiresCloseVehiclePhotos,
    required this.requiresOtpOnClose,
    required this.startEvidenceTypes,
    required this.closeEvidenceTypes,
  });

  final bool requiresStartSelfie;
  final bool requiresCloseSelfie;
  final bool requiresStartOdometer;
  final bool requiresVehiclePhotos;
  final bool requiresSecondaryVehiclePhotos;
  final bool requiresHandoverChecklist;
  final bool requiresCustomChecklist;
  final bool requiresCloseOdometer;
  final bool requiresCloseVehiclePhotos;
  final bool requiresOtpOnClose;
  final List<TripEvidenceType> startEvidenceTypes;
  final List<TripEvidenceType> closeEvidenceTypes;

  /// Derives requirements from trip classification fields.
  ///
  /// Vehicle Change parent+child legs: each leg uses single-vehicle evidence
  /// (handover is Leg 1 close OTP). Legacy flat VC (no legs) keeps dual photos.
  factory TripEvidenceRequirements.forTrip(Trip trip) {
    final isOtherWorks = trip.category == TripCategory.otherWorks;
    final isVcLeg = trip.parentTripId != null;
    final isLegacyFlatVc = trip.category == TripCategory.vehicleChange &&
        trip.parentTripId == null &&
        trip.legs.isEmpty;
    final isB2c = trip.entityType == TripEntityType.b2c;
    // Backend: B2C always needs 4 angles; B2B OTHER_WORKS does not.
    final needsVehiclePhotos = isB2c || !isOtherWorks;
    final needsOtp = switch (trip.category) {
      TripCategory.otherWorks => trip.otpRequired,
      TripCategory.delivery ||
      TripCategory.returnTrip ||
      TripCategory.vehicleChange =>
        true,
    };
    // Legs always OTP; B2C always OTP.
    final otpOnClose = isB2c || isVcLeg ? true : needsOtp;
    final needsSecondary = isLegacyFlatVc;

    final hasCustomChecklist =
        isOtherWorks && (trip.customChecklistConfig?.isNotEmpty ?? false);
    final hasCustomPhotoStep = hasCustomChecklist &&
        (trip.customChecklistConfig ?? const [])
            .any((c) => c.type == CustomChecklistItemType.photo);

    final startTypes = <TripEvidenceType>[
      TripEvidenceType.startOdometer,
      if (needsVehiclePhotos) ...const [
        TripEvidenceType.vehicleFront,
        TripEvidenceType.vehicleBack,
        TripEvidenceType.vehicleLeft,
        TripEvidenceType.vehicleRight,
      ],
      if (needsSecondary) ...const [
        TripEvidenceType.secondaryVehicleFront,
        TripEvidenceType.secondaryVehicleBack,
        TripEvidenceType.secondaryVehicleLeft,
        TripEvidenceType.secondaryVehicleRight,
      ],
      if (hasCustomPhotoStep) TripEvidenceType.customStep,
    ];

    final closeTypes = <TripEvidenceType>[
      if (needsVehiclePhotos) ...const [
        TripEvidenceType.vehicleFront,
        TripEvidenceType.vehicleBack,
        TripEvidenceType.vehicleLeft,
        TripEvidenceType.vehicleRight,
      ],
      TripEvidenceType.endOdometer,
    ];

    return TripEvidenceRequirements(
      requiresStartSelfie: true,
      requiresCloseSelfie: true,
      requiresStartOdometer: true,
      requiresVehiclePhotos: needsVehiclePhotos,
      requiresSecondaryVehiclePhotos: needsSecondary,
      requiresHandoverChecklist: isLegacyFlatVc,
      // Checklist is optional for OTHER_WORKS — only show when config exists.
      requiresCustomChecklist:
          isOtherWorks && (trip.customChecklistConfig?.isNotEmpty ?? false),
      requiresCloseOdometer: true,
      requiresCloseVehiclePhotos: needsVehiclePhotos,
      requiresOtpOnClose: otpOnClose,
      startEvidenceTypes: List.unmodifiable(startTypes),
      closeEvidenceTypes: List.unmodifiable(closeTypes),
    );
  }
}
