import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fixtures/backend_driver_trip_payloads.dart';

/// Parses mapper-shaped payloads and asserts trip-management behaviour for
/// every unique category / VC resume state the driver app must handle.
void main() {
  const resolver = TripNextActionResolver();

  group('DELIVERY (B2B)', () {
    test('assigned payload → startTrip; OTP receiver label', () {
      final trip = TripModel.fromJson(deliveryAssignedPayload()).toEntity();

      expect(trip.category, TripCategory.delivery);
      expect(trip.entityType, TripEntityType.b2b);
      expect(trip.status, TripStatus.assigned);
      expect(trip.otpRequired, isTrue);

      final action = resolver.resolve(trip);
      expect(action.kind, TripNextActionKind.startTrip);
      expect(action.targetTripId, 'trip-delivery-1');
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.receiverOtpLabel);
    });

    test('ongoing payload → addExpenses then closeTrip when ready', () {
      final trip = TripModel.fromJson(deliveryOngoingPayload()).toEntity();

      expect(trip.status, TripStatus.ongoing);
      expect(trip.startedAt, isNotNull);
      expect(trip.startOdometerReading, 12000);

      expect(
        resolver.resolve(trip, expensesReady: false).kind,
        TripNextActionKind.addExpenses,
      );
      expect(
        resolver.resolve(trip, expensesReady: true).kind,
        TripNextActionKind.closeTrip,
      );
    });

    test('close with PENDING_REVIEW + explanationRequired maps hold', () {
      final trip =
          TripModel.fromJson(deliveryCloseExplanationRequiredPayload()).toEntity();

      expect(trip.status, TripStatus.closed);
      expect(trip.payoutHoldStatus, TripPayoutHoldStatus.held);
      expect(trip.discrepancyPercent, closeTo(108.3, 0.01));
      expect(trip.walletCreditAmount, isNull);
      expect(trip.hasCloseSelfie, isTrue);
      // Close response field is consumed by datasource; entity holds hold state.
      expect(
        deliveryCloseExplanationRequiredPayload()['explanationRequired'],
        isTrue,
      );
      expect(resolver.resolve(trip).kind, TripNextActionKind.completed);
    });

    test('startLocked from API matches client 1h buffer policy', () {
      final farFuture = DateTime.now().toUtc().add(const Duration(hours: 5));
      final lockedJson = deliveryAssignedPayload(startLocked: true)
        ..['scheduledAt'] = farFuture.toIso8601String();
      final trip = TripModel.fromJson(lockedJson).toEntity();

      expect(lockedJson['startLocked'], isTrue);
      expect(trip.isStartLockedAt(), isTrue);
      expect(trip.canStart, isFalse);

      final unlockedAt = trip.startUnlockAt.add(const Duration(minutes: 1));
      expect(trip.isStartLockedAt(unlockedAt), isFalse);
    });
  });

  group('RETURN', () {
    test('assigned RETURN uses yard receiver OTP label', () {
      final trip = TripModel.fromJson(returnAssignedPayload()).toEntity();

      expect(trip.category, TripCategory.returnTrip);
      expect(resolver.resolve(trip).kind, TripNextActionKind.startTrip);
      expect(
        TripOtpResolution.labelFor(trip),
        TripOtpResolution.yardReceiverOtpLabel,
      );
    });
  });

  group('OTHER_WORKS', () {
    test('parses checklist + otpRequired false; expenses then close', () {
      final trip = TripModel.fromJson(otherWorksOngoingPayload()).toEntity();

      expect(trip.category, TripCategory.otherWorks);
      expect(trip.otpRequired, isFalse);
      expect(trip.workType, 'Yard cleanup duty');
      expect(trip.customChecklistConfig, hasLength(2));
      expect(trip.customChecklistConfig!.first.id, 'gloves');
      expect(TripOtpResolution.isRequired(trip), isFalse);
      expect(
        resolver.resolve(trip, expensesReady: false).kind,
        TripNextActionKind.addExpenses,
      );
      expect(
        resolver.resolve(trip, expensesReady: true).kind,
        TripNextActionKind.closeTrip,
      );
    });

    test('parses typed checklist config (checkbox, photo, number, text)', () {
      final trip = TripModel.fromJson(
        otherWorksTypedChecklistAssignedPayload(),
      ).toEntity();

      expect(trip.category, TripCategory.otherWorks);
      expect(trip.workType, 'Refuel');
      expect(trip.otpRequired, isFalse);
      expect(trip.customChecklistConfig, hasLength(4));
      expect(
        trip.customChecklistConfig!.map((e) => e.type).toList(),
        [
          CustomChecklistItemType.checkbox,
          CustomChecklistItemType.photo,
          CustomChecklistItemType.number,
          CustomChecklistItemType.text,
        ],
      );
      expect(resolver.resolve(trip).kind, TripNextActionKind.startTrip);
    });
  });

  group('B2C ROUND_TRIP', () {
    test('customer OTP label and start action', () {
      final trip = TripModel.fromJson(b2cRoundTripAssignedPayload()).toEntity();

      expect(trip.entityType, TripEntityType.b2c);
      expect(trip.b2cType, TripB2cType.roundTrip);
      expect(trip.isB2c, isTrue);
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.customerOtpLabel);
      expect(resolver.resolve(trip).kind, TripNextActionKind.startTrip);
    });
  });

  group('VEHICLE_CHANGE parent + legs', () {
    test('assigned parent with legs → startLeg 1 targeting child id', () {
      final trip =
          TripModel.fromJson(vehicleChangeParentAssignedPayload()).toEntity();

      expect(trip.category, TripCategory.vehicleChange);
      expect(trip.isVehicleChangeExchange, isTrue);
      expect(trip.sortedLegs, hasLength(2));
      expect(trip.parentTripId, isNull);

      final action = resolver.resolve(trip);
      expect(action.kind, TripNextActionKind.startLeg);
      expect(action.legIndex, 1);
      expect(action.targetTripId, 'trip-vc-leg-1');
      expect(trip.activeLeg?.id, 'trip-vc-leg-1');
    });

    test('leg1 ongoing without expenses → addExpensesLeg', () {
      final trip = TripModel.fromJson(
        vehicleChangeParentLeg1OngoingPayload(),
      ).toEntity();

      final action = resolver.resolve(trip, expensesReady: false);
      expect(action.kind, TripNextActionKind.addExpensesLeg);
      expect(action.legIndex, 1);
      expect(action.targetTripId, 'trip-vc-leg-1');
    });

    test('leg1 ongoing with hasExpenses from API → closeLeg', () {
      final trip = TripModel.fromJson(
        vehicleChangeParentLeg1OngoingPayload(leg1HasExpenses: true),
      ).toEntity();

      expect(trip.legs.first.hasExpenses, isTrue);
      final action = resolver.resolve(trip, expensesReady: false);
      expect(action.kind, TripNextActionKind.closeLeg);
      expect(action.legIndex, 1);
    });

    test('resume after leg1 closed → startLeg 2', () {
      final trip = TripModel.fromJson(
        vehicleChangeParentResumeLeg2Payload(),
      ).toEntity();

      final action = resolver.resolve(trip);
      expect(action.kind, TripNextActionKind.startLeg);
      expect(action.legIndex, 2);
      expect(action.targetTripId, 'trip-vc-leg-2');

      final asLeg = trip.asLegTrip(trip.activeLeg!);
      expect(asLeg.id, 'trip-vc-leg-2');
      expect(asLeg.parentTripId, 'trip-vc-parent');
      expect(asLeg.category, TripCategory.delivery);
      expect(asLeg.vehicleNeeded, 'Mahindra Bolero');
    });

    test('parent PENDING_REVIEW from leg hold maps to held', () {
      final trip = TripModel.fromJson(
        vehicleChangeParentHeldFromLegPayload(),
      ).toEntity();

      // Mapper.resolvePayoutHoldStatus bubbles leg PENDING_REVIEW onto parent.
      expect(trip.payoutHoldStatus, TripPayoutHoldStatus.held);
      expect(trip.status, TripStatus.ongoing);

      final action = resolver.resolve(trip, expensesReady: false);
      expect(action.kind, TripNextActionKind.addExpensesLeg);
      expect(action.legIndex, 2);
    });

    test('both legs closed → completed', () {
      final trip =
          TripModel.fromJson(vehicleChangeParentClosedPayload()).toEntity();

      expect(trip.status, TripStatus.closed);
      expect(trip.walletCreditAmount, 450);
      expect(resolver.resolve(trip).kind, TripNextActionKind.completed);
    });
  });

  group('list envelope', () {
    test('parses mixed-category trips from { trips: [...] }', () {
      final envelope = backendDriverTripsListPayload([
        deliveryAssignedPayload(),
        returnAssignedPayload(),
        otherWorksOngoingPayload(),
        b2cRoundTripAssignedPayload(),
        vehicleChangeParentResumeLeg2Payload(),
      ]);

      final trips = (envelope['trips'] as List)
          .whereType<Map>()
          .map((e) => TripModel.fromJson(Map<String, dynamic>.from(e)).toEntity())
          .toList();

      expect(trips, hasLength(5));
      expect(
        trips.map((t) => t.category).toSet(),
        containsAll([
          TripCategory.delivery,
          TripCategory.returnTrip,
          TripCategory.otherWorks,
          TripCategory.vehicleChange,
        ]),
      );
      expect(trips.where((t) => t.isB2c), hasLength(1));

      final vc = trips.firstWhere((t) => t.category == TripCategory.vehicleChange);
      expect(resolver.resolve(vc).legIndex, 2);
    });
  });

  group('resumable closureProgress', () {
    test('parses all nextStep and emailRequestStatus states and unlocks close', () {
      final atEvidence = TripModel.fromJson(
        ongoingResumableClosurePayload(
          zeroExpensesConfirmed: true,
          hasCloseSelfie: true,
          nextStep: 'CLOSURE_EVIDENCE',
        ),
      ).toEntity();

      expect(atEvidence.hasCloseSelfie, isTrue);
      expect(atEvidence.closureProgress, isNotNull);
      expect(atEvidence.closureProgress!.zeroExpensesConfirmed, isTrue);
      expect(atEvidence.closureProgress!.expensesUnlocked, isTrue);
      expect(atEvidence.closureProgress!.nextStep, ClosureNextStep.closureEvidence);
      expect(resolver.resolve(atEvidence).kind, TripNextActionKind.closeTrip);

      final atRequestOtp = TripModel.fromJson(
        ongoingResumableClosurePayload(
          savedExpenseCount: 2,
          closureEvidenceSubmitted: true,
          emailRequestStatus: 'FAILED',
          nextStep: 'REQUEST_OTP',
        ),
      ).toEntity();
      expect(atRequestOtp.closureProgress!.savedExpenseCount, 2);
      expect(atRequestOtp.closureProgress!.emailRequestStatus, ClosureEmailStatus.failed);
      expect(atRequestOtp.closureProgress!.canResumeAtOtp, isTrue);

      final atEnterOtp = TripModel.fromJson(
        ongoingResumableClosurePayload(
          closureEvidenceSubmitted: true,
          emailRequestStatus: 'ACCEPTED',
          emailLinkExpiresAt: '2026-11-24T06:00:00.000Z',
          nextStep: 'ENTER_OTP',
        ),
      ).toEntity();
      expect(atEnterOtp.closureProgress!.emailRequestStatus, ClosureEmailStatus.sent);
      expect(
        atEnterOtp.closureProgress!.emailLinkExpiresAt,
        DateTime.utc(2026, 11, 24, 6, 0),
      );
      expect(atEnterOtp.closureProgress!.nextStep, ClosureNextStep.enterOtp);

      final readyToClose = TripModel.fromJson(
        ongoingResumableClosurePayload(
          category: 'OTHER_WORKS',
          otpRequired: false,
          zeroExpensesConfirmed: true,
          closureEvidenceSubmitted: true,
          nextStep: 'READY_TO_CLOSE',
        ),
      ).toEntity();
      expect(readyToClose.closureProgress!.isReadyToClose, isTrue);
      expect(readyToClose.closureProgress!.otpRequired, isFalse);
    });
  });
}
