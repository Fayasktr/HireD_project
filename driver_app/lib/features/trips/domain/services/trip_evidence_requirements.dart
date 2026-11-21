import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';

/// Pure matrix of start/close evidence steps for a classified trip.
class TripEvidenceRequirements {
  const TripEvidenceRequirements({
    required this.requiresStartOdometer,
    required this.requiresVehiclePhotos,
    required this.requiresSecondaryVehiclePhotos,
    required this.requiresHandoverChecklist,
    required this.requiresCustomChecklist,
    required this.requiresCloseOdometer,
    required this.requiresOtpOnClose,
    required this.startEvidenceTypes,
    required this.closeEvidenceTypes,
  });

  final bool requiresStartOdometer;
  final bool requiresVehiclePhotos;
  final bool requiresSecondaryVehiclePhotos;
  final bool requiresHandoverChecklist;
  final bool requiresCustomChecklist;
  final bool requiresCloseOdometer;
  final bool requiresOtpOnClose;
  final List<TripEvidenceType> startEvidenceTypes;
  final List<TripEvidenceType> closeEvidenceTypes;

  /// Derives requirements from trip classification fields.
  factory TripEvidenceRequirements.forTrip(Trip trip) {
    final isOtherWorks = trip.category == TripCategory.otherWorks;
    final isVehicleChange = trip.category == TripCategory.vehicleChange;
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
    // B2C always OTP regardless of category defaults above.
    final otpOnClose = isB2c ? true : needsOtp;

    final startTypes = <TripEvidenceType>[
      TripEvidenceType.startOdometer,
      if (needsVehiclePhotos) ...const [
        TripEvidenceType.vehicleFront,
        TripEvidenceType.vehicleBack,
        TripEvidenceType.vehicleLeft,
        TripEvidenceType.vehicleRight,
      ],
      if (isVehicleChange) ...const [
        TripEvidenceType.secondaryVehicleFront,
        TripEvidenceType.secondaryVehicleBack,
        TripEvidenceType.secondaryVehicleLeft,
        TripEvidenceType.secondaryVehicleRight,
      ],
    ];

    return TripEvidenceRequirements(
      requiresStartOdometer: true,
      requiresVehiclePhotos: needsVehiclePhotos,
      requiresSecondaryVehiclePhotos: isVehicleChange,
      requiresHandoverChecklist: isVehicleChange,
      requiresCustomChecklist: isOtherWorks,
      requiresCloseOdometer: true,
      requiresOtpOnClose: otpOnClose,
      startEvidenceTypes: List.unmodifiable(startTypes),
      closeEvidenceTypes: const [TripEvidenceType.endOdometer],
    );
  }
}
