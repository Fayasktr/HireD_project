import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';

/// UX labels + whether close OTP is required for a trip.
class TripOtpResolution {
  TripOtpResolution._();

  static const receiverOtpLabel = 'Receiver OTP';
  static const yardReceiverOtpLabel = 'Yard Receiver OTP';
  static const customerOtpLabel = 'Customer OTP';
  static const dropOtpHint = 'dropOtp';

  static bool isRequired(Trip trip) {
    return TripEvidenceRequirements.forTrip(trip).requiresOtpOnClose;
  }

  /// Human label for the OTP field; null when OTP is skipped.
  static String? labelFor(Trip trip) {
    if (!isRequired(trip)) return null;

    if (trip.entityType == TripEntityType.b2c) {
      return customerOtpLabel;
    }

    return switch (trip.category) {
      TripCategory.returnTrip => yardReceiverOtpLabel,
      TripCategory.delivery || TripCategory.vehicleChange => receiverOtpLabel,
      TripCategory.otherWorks => receiverOtpLabel,
    };
  }
}
