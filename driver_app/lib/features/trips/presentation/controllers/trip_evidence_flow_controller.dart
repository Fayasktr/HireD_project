import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/handover_checklist.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:driver_app/features/trips/domain/services/odometer_gps_cross_check.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:flutter/foundation.dart';

/// Snapshot of in-progress evidence wizard state (in-session draft).
class TripEvidenceDraft {
  TripEvidenceDraft.fromFlow(TripEvidenceFlowController flow)
    : step = flow.step,
      frontPath = flow.frontPath,
      backPath = flow.backPath,
      leftPath = flow.leftPath,
      rightPath = flow.rightPath,
      secondaryFrontPath = flow.secondaryFrontPath,
      secondaryBackPath = flow.secondaryBackPath,
      secondaryLeftPath = flow.secondaryLeftPath,
      secondaryRightPath = flow.secondaryRightPath,
      keyHandoverConfirmed = flow.keyHandoverConfirmed,
      handoverNotes = flow.handoverNotes,
      checklistCompletions = Map.of(flow.checklistCompletions),
      checklistPhotoPaths = Map.of(flow.checklistPhotoPaths),
      checklistNumberInputs = Map.of(flow.checklistNumberInputs),
      checklistTextValues = Map.of(flow.checklistTextValues),
      startSelfieObjectKey = flow.startSelfieObjectKey,
      closeSelfieVerified = flow.closeSelfieVerified,
      startOdometerReading = flow.startOdometerReading,
      startOdometerPhotoPath = flow.startOdometerPhotoPath,
      endOdometerReading = flow.endOdometerReading,
      endOdometerPhotoPath = flow.endOdometerPhotoPath;

  final TripEvidenceFlowStep step;
  final String? frontPath;
  final String? backPath;
  final String? leftPath;
  final String? rightPath;
  final String? secondaryFrontPath;
  final String? secondaryBackPath;
  final String? secondaryLeftPath;
  final String? secondaryRightPath;
  final bool keyHandoverConfirmed;
  final String? handoverNotes;
  final Map<String, bool> checklistCompletions;
  final Map<String, String> checklistPhotoPaths;
  final Map<String, String> checklistNumberInputs;
  final Map<String, String> checklistTextValues;
  final String? startSelfieObjectKey;
  final bool closeSelfieVerified;
  final double? startOdometerReading;
  final String? startOdometerPhotoPath;
  final double? endOdometerReading;
  final String? endOdometerPhotoPath;

  void applyTo(TripEvidenceFlowController flow) {
    flow
      ..frontPath = frontPath
      ..backPath = backPath
      ..leftPath = leftPath
      ..rightPath = rightPath
      ..secondaryFrontPath = secondaryFrontPath
      ..secondaryBackPath = secondaryBackPath
      ..secondaryLeftPath = secondaryLeftPath
      ..secondaryRightPath = secondaryRightPath
      ..keyHandoverConfirmed = keyHandoverConfirmed
      ..handoverNotes = handoverNotes
      ..startSelfieObjectKey = startSelfieObjectKey
      ..closeSelfieVerified = closeSelfieVerified
      ..startOdometerReading = startOdometerReading
      ..startOdometerPhotoPath = startOdometerPhotoPath
      ..endOdometerReading = endOdometerReading
      ..endOdometerPhotoPath = endOdometerPhotoPath;
    flow.checklistCompletions.addAll(checklistCompletions);
    flow.checklistPhotoPaths.addAll(checklistPhotoPaths);
    flow.checklistNumberInputs.addAll(checklistNumberInputs);
    flow.checklistTextValues.addAll(checklistTextValues);
    if (flow.plan.contains(step)) flow.goTo(step);
  }
}

/// Presentation state machine for Phase 2 evidence start/close.
class TripEvidenceFlowController extends ChangeNotifier {
  TripEvidenceFlowController({required Trip trip})
    : _trip = trip,
      _plan = TripEvidenceFlowPlan.forTrip(trip),
      _reqs = TripEvidenceRequirements.forTrip(trip),
      _step = TripEvidenceFlowPlan.forTrip(trip).steps.first {
    _seedSavedChecklist();
  }

  void _seedSavedChecklist() {
    for (final saved in _trip.customChecklistItems) {
      final config = _configForSaved(saved);
      if (config == null) continue;
      final key = config.id;
      switch (config.type) {
        case CustomChecklistItemType.checkbox:
          checklistCompletions[key] = saved.completed;
        case CustomChecklistItemType.photo:
          if (saved.photoPath != null && saved.photoPath!.isNotEmpty) {
            checklistPhotoPaths[key] = saved.photoPath!;
          }
        case CustomChecklistItemType.number:
          if (saved.value is num) {
            checklistNumberInputs[key] = '${saved.value}';
          }
        case CustomChecklistItemType.text:
          if (saved.value is String) {
            checklistTextValues[key] = saved.value as String;
          }
      }
    }
  }

  CustomChecklistConfigItem? _configForSaved(
    CustomChecklistItemCompletion saved,
  ) {
    final config = _trip.customChecklistConfig ?? const [];
    for (final item in config) {
      if (item.id.isNotEmpty && item.id == saved.id) return item;
    }
    for (final item in config) {
      if (item.label == saved.label) return item;
    }
    return null;
  }

  Trip _trip;
  TripEvidenceFlowPlan _plan;
  TripEvidenceRequirements _reqs;
  TripEvidenceFlowStep _step;

  String? frontPath;
  String? backPath;
  String? leftPath;
  String? rightPath;
  String? secondaryFrontPath;
  String? secondaryBackPath;
  String? secondaryLeftPath;
  String? secondaryRightPath;
  bool keyHandoverConfirmed = false;
  String? handoverNotes;
  final Map<String, bool> checklistCompletions = {};
  final Map<String, String> checklistPhotoPaths = {};
  final Map<String, String> checklistNumberInputs = {};
  final Map<String, String> checklistTextValues = {};

  /// Uploaded start selfie S3 object key (`trip-start-selfies/...`).
  String? startSelfieObjectKey;
  bool closeSelfieVerified = false;

  double? startOdometerReading;
  String? startOdometerPhotoPath;
  double? endOdometerReading;
  String? endOdometerPhotoPath;
  String? driverExplanation;
  bool gpsSignalPoor = false;
  double? gpsDistanceKm;
  String? otp;

  Trip get trip => _trip;
  TripEvidenceFlowPlan get plan => _plan;
  TripEvidenceRequirements get requirements => _reqs;
  TripEvidenceFlowStep get step => _step;

  void bindTrip(Trip trip) {
    _trip = trip;
    _plan = TripEvidenceFlowPlan.forTrip(trip);
    _reqs = TripEvidenceRequirements.forTrip(trip);
    if (!_plan.contains(_step)) {
      _step = _plan.steps.first;
    }
    notifyListeners();
  }

  /// Camera-only evidence capture. Gallery is rejected.
  String? setEvidencePhoto({
    required String slot,
    required String path,
    required EvidenceCaptureSource source,
  }) {
    if (!EvidenceCaptureSource.isAllowed(source)) {
      return 'Evidence photos must be taken with the camera';
    }
    if (path.trim().isEmpty) {
      return 'Photo path is empty';
    }
    switch (slot) {
      case 'front':
        frontPath = path;
      case 'back':
        backPath = path;
      case 'left':
        leftPath = path;
      case 'right':
        rightPath = path;
      case 'secondaryFront':
        secondaryFrontPath = path;
      case 'secondaryBack':
        secondaryBackPath = path;
      case 'secondaryLeft':
        secondaryLeftPath = path;
      case 'secondaryRight':
        secondaryRightPath = path;
      case 'startOdometer':
        startOdometerPhotoPath = path;
      case 'endOdometer':
        endOdometerPhotoPath = path;
      default:
        return 'Unknown evidence slot';
    }
    notifyListeners();
    return null;
  }

  VehiclePhotoSet? get vehiclePhotos {
    if (frontPath == null ||
        backPath == null ||
        leftPath == null ||
        rightPath == null) {
      return null;
    }
    return VehiclePhotoSet(
      front: frontPath!,
      back: backPath!,
      left: leftPath!,
      right: rightPath!,
    );
  }

  VehiclePhotoSet? get secondaryVehiclePhotos {
    if (secondaryFrontPath == null ||
        secondaryBackPath == null ||
        secondaryLeftPath == null ||
        secondaryRightPath == null) {
      return null;
    }
    return VehiclePhotoSet(
      front: secondaryFrontPath!,
      back: secondaryBackPath!,
      left: secondaryLeftPath!,
      right: secondaryRightPath!,
    );
  }

  HandoverChecklist? get handoverChecklist {
    if (!_reqs.requiresHandoverChecklist) return null;
    return HandoverChecklist(
      keyHandoverConfirmed: keyHandoverConfirmed,
      notes: handoverNotes,
    );
  }

  /// Camera-only checklist photo capture. Gallery is rejected.
  String? setChecklistPhoto({
    required String id,
    required String path,
    required EvidenceCaptureSource source,
  }) {
    if (!EvidenceCaptureSource.isAllowed(source)) {
      return 'Evidence photos must be taken with the camera';
    }
    if (path.trim().isEmpty) {
      return 'Photo path is empty';
    }
    checklistPhotoPaths[id] = path;
    notifyListeners();
    return null;
  }

  void setChecklistCheckbox(String id, bool completed) {
    checklistCompletions[id] = completed;
    notifyListeners();
  }

  void setChecklistNumber(String id, String raw) {
    // Local only — do not notify flow listeners while typing.
    checklistNumberInputs[id] = raw;
  }

  void setChecklistText(String id, String raw) {
    // Local only — do not notify flow listeners while typing.
    checklistTextValues[id] = raw;
  }

  static num? parseChecklistNumber(String? raw) {
    final trimmed = raw?.trim() ?? '';
    if (trimmed.isEmpty) return null;
    final parsed = num.tryParse(trimmed);
    if (parsed == null || !parsed.isFinite) return null;
    return parsed;
  }

  /// True when any entered input is well-formed (empty is allowed at start;
  /// required checklist steps are enforced during the trip / at close).
  bool isChecklistInputWellFormed(CustomChecklistConfigItem item) {
    if (item.type != CustomChecklistItemType.number) return true;
    final raw = checklistNumberInputs[item.id]?.trim() ?? '';
    if (raw.isEmpty) return true;
    return parseChecklistNumber(raw) != null;
  }

  bool isChecklistItemValid(CustomChecklistConfigItem item) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        return !item.required || (checklistCompletions[item.id] ?? false);
      case CustomChecklistItemType.photo:
        return !item.required ||
            (checklistPhotoPaths[item.id]?.trim().isNotEmpty ?? false);
      case CustomChecklistItemType.number:
        final raw = checklistNumberInputs[item.id]?.trim() ?? '';
        if (raw.isEmpty) return !item.required;
        return parseChecklistNumber(raw) != null;
      case CustomChecklistItemType.text:
        return !item.required ||
            (checklistTextValues[item.id]?.trim().isNotEmpty ?? false);
    }
  }

  /// Only answered items are sent at start; empty means start with none.
  List<CustomChecklistItemCompletion>? get customChecklistItems {
    if (!_reqs.requiresCustomChecklist) return null;
    final config = _trip.customChecklistConfig ?? const [];
    final answered = [
      for (final item in config)
        if (_buildChecklistCompletion(item).completed)
          _buildChecklistCompletion(item),
    ];
    return answered.isEmpty ? null : answered;
  }

  CustomChecklistItemCompletion _buildChecklistCompletion(
    CustomChecklistConfigItem item,
  ) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        return CustomChecklistItemCompletion(
          id: item.id,
          label: item.label,
          type: item.type,
          completed: checklistCompletions[item.id] ?? false,
        );
      case CustomChecklistItemType.photo:
        final path = checklistPhotoPaths[item.id]?.trim();
        final hasPhoto = path != null && path.isNotEmpty;
        return CustomChecklistItemCompletion(
          id: item.id,
          label: item.label,
          type: item.type,
          completed: hasPhoto,
          photoPath: hasPhoto ? path : null,
        );
      case CustomChecklistItemType.number:
        final parsed = parseChecklistNumber(checklistNumberInputs[item.id]);
        return CustomChecklistItemCompletion(
          id: item.id,
          label: item.label,
          type: item.type,
          completed: parsed != null,
          value: parsed,
        );
      case CustomChecklistItemType.text:
        final text = checklistTextValues[item.id]?.trim();
        final hasText = text != null && text.isNotEmpty;
        return CustomChecklistItemCompletion(
          id: item.id,
          label: item.label,
          type: item.type,
          completed: hasText,
          value: hasText ? text : null,
        );
    }
  }

  bool get canAdvanceFromStartSelfie =>
      startSelfieObjectKey != null && startSelfieObjectKey!.trim().isNotEmpty;

  bool get canAdvanceFromCloseSelfie => closeSelfieVerified;

  bool get canAdvanceFromCloseVehiclePhotos {
    if (!_reqs.requiresCloseVehiclePhotos) return true;
    final photos = vehiclePhotos;
    return photos != null && photos.isComplete;
  }

  bool get canAdvanceFromPreTrip {
    if (_reqs.requiresVehiclePhotos) {
      final photos = vehiclePhotos;
      if (photos == null || !photos.isComplete) return false;
    }
    if (_reqs.requiresSecondaryVehiclePhotos) {
      final photos = secondaryVehiclePhotos;
      if (photos == null || !photos.isComplete) return false;
    }
    if (_reqs.requiresHandoverChecklist && !keyHandoverConfirmed) {
      return false;
    }
    if (_reqs.requiresCustomChecklist) {
      final config = _trip.customChecklistConfig ?? const [];
      for (final item in config) {
        if (!isChecklistInputWellFormed(item)) return false;
      }
    }
    return true;
  }

  /// Moves to the previous step within [wizardSteps]; false when already first.
  ///
  /// A completed selfie step is locked: once the selfie is uploaded /
  /// verified, back from the next step leaves the flow instead of
  /// revisiting the selfie.
  bool retreatWithin(List<TripEvidenceFlowStep> wizardSteps) {
    final index = wizardSteps.indexOf(_step);
    if (index <= 0) return false;
    final previous = wizardSteps[index - 1];
    if (previous == TripEvidenceFlowStep.startSelfie &&
        canAdvanceFromStartSelfie) {
      return false;
    }
    if (previous == TripEvidenceFlowStep.closeSelfie &&
        canAdvanceFromCloseSelfie) {
      return false;
    }
    goTo(previous);
    return true;
  }

  bool get canAdvanceFromStartOdometer =>
      startOdometerReading != null &&
      startOdometerReading! >= 0 &&
      (startOdometerPhotoPath?.trim().isNotEmpty ?? false);

  bool get canAdvanceFromEndOdometer =>
      endOdometerReading != null &&
      endOdometerReading! >= 0 &&
      (endOdometerPhotoPath?.trim().isNotEmpty ?? false);

  OdometerGpsCrossCheckResult evaluateCrossCheck() {
    return OdometerGpsCrossCheck.evaluate(
      startOdometerReading: startOdometerReading ?? 0,
      endOdometerReading: endOdometerReading ?? 0,
      gpsDistanceKm: gpsDistanceKm,
      gpsSignalPoor: gpsSignalPoor,
    );
  }

  bool get canAdvanceFromDiscrepancy {
    final cross = evaluateCrossCheck();
    if (!cross.explanationRequired) return true;
    return OdometerGpsCrossCheck.isExplanationValid(driverExplanation);
  }

  void goTo(TripEvidenceFlowStep step) {
    if (!_plan.contains(step) &&
        step != TripEvidenceFlowStep.discrepancyExplanation) {
      return;
    }
    _step = step;
    notifyListeners();
  }

  /// Advances when the current step's local gates pass.
  bool advance() {
    final allowed = switch (_step) {
      TripEvidenceFlowStep.startSelfie => canAdvanceFromStartSelfie,
      TripEvidenceFlowStep.preTripPhotos => canAdvanceFromPreTrip,
      TripEvidenceFlowStep.startOdometer => canAdvanceFromStartOdometer,
      TripEvidenceFlowStep.execution => true,
      TripEvidenceFlowStep.closeSelfie => canAdvanceFromCloseSelfie,
      TripEvidenceFlowStep.closeVehiclePhotos =>
        canAdvanceFromCloseVehiclePhotos,
      TripEvidenceFlowStep.endOdometer => canAdvanceFromEndOdometer,
      TripEvidenceFlowStep.discrepancyExplanation => canAdvanceFromDiscrepancy,
      TripEvidenceFlowStep.otp => true,
      TripEvidenceFlowStep.completed => false,
    };
    if (!allowed) return false;
    final next = _plan.nextAfter(_step);
    if (next == null) return false;
    goTo(next);
    return true;
  }
}
