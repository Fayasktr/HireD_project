import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/evidence/trip_evidence_camera_capture.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/ongoing_custom_checklist_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_selfie_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_step_header.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/services.dart';
import 'package:fpdart/fpdart.dart' hide State;
import 'package:material_ui/material_ui.dart';

/// Start selfie → pre-trip photos → start odometer → start API.
class TripStartEvidenceScreen extends StatefulWidget {
  const TripStartEvidenceScreen({
    super.key,
    required this.trip,
    this.actionsController,
    this.capturePhoto,
    this.captureSelfie,
    this.deviceLocation,
  });

  final Trip trip;
  final TripActionsController? actionsController;
  final Future<String?> Function(BuildContext context)? capturePhoto;
  final Future<String?> Function(BuildContext context)? captureSelfie;
  final TripDeviceLocation? deviceLocation;

  @override
  State<TripStartEvidenceScreen> createState() =>
      _TripStartEvidenceScreenState();
}

class _TripStartEvidenceScreenState extends State<TripStartEvidenceScreen> {
  late final TripEvidenceFlowController _flow;
  late final TripActionsController _actions;
  late final TextEditingController _odometerController;

  @override
  void initState() {
    super.initState();
    _flow = TripEvidenceFlowController(trip: widget.trip);
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    final draft = _actions.evidenceDraftFor(
      _actions.draftScopeFor(widget.trip),
    );
    if (draft != null) {
      draft.applyTo(_flow);
    }
    // Selfie already uploaded in a previous visit: skip its step.
    if (_flow.step == TripEvidenceFlowStep.startSelfie &&
        _flow.canAdvanceFromStartSelfie) {
      _flow.advance();
    }
    _flow.addListener(_persistDraft);
    _odometerController = TextEditingController(
      text: _flow.startOdometerReading?.toString() ?? '',
    );
    // Keep the typed reading in the draft so leaving/reopening keeps it.
    _odometerController.addListener(() {
      _flow.startOdometerReading = double.tryParse(
        _odometerController.text.trim(),
      );
      _persistDraft();
    });
  }

  void _persistDraft() {
    _actions.saveEvidenceDraft(_actions.draftScopeFor(widget.trip), _flow);
  }

  @override
  void dispose() {
    _persistDraft();
    _flow.removeListener(_persistDraft);
    _flow.dispose();
    _odometerController.dispose();
    super.dispose();
  }

  bool _handleBack() {
    if (_flow.retreatWithin(_wizardSteps)) return true;
    return false;
  }

  Future<void> _captureAndUploadStartSelfie({bool retake = false}) async {
    // Already uploaded (e.g. after stepping back): just move forward.
    if (!retake && _flow.canAdvanceFromStartSelfie) {
      _flow.advance();
      return;
    }
    final selfiePath = widget.captureSelfie != null
        ? await widget.captureSelfie!(context)
        : (await captureTripSelfie(
            context,
            purpose: TripSelfiePurpose.start,
          ))?.path;
    if (selfiePath == null || !mounted) return;

    showTripProcessingDialog(
      context,
      title: TripsStrings.closeSelfieUploading,
      subtitle: TripsStrings.startingTripSubtitle,
    );
    final uploaded = await _actions.uploadStartSelfie(
      trip: widget.trip,
      localPath: selfiePath,
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;

    uploaded.fold((failure) => AppSnackBar.error(context, failure.message), (
      objectKey,
    ) {
      _flow.startSelfieObjectKey = objectKey;
      _flow.advance();
      AppSnackBar.success(context, TripsStrings.selfieUploaded);
    });
  }

  Future<String?> _pickCameraPhoto() async {
    if (widget.capturePhoto != null) {
      return widget.capturePhoto!(context);
    }
    final file = await captureTripEvidencePhoto(context);
    return file?.path;
  }

  Future<void> _captureSlot(String slot) async {
    final path = await _pickCameraPhoto();
    if (path == null || !mounted) return;
    final err = _flow.setEvidencePhoto(
      slot: slot,
      path: path,
      source: EvidenceCaptureSource.camera,
    );
    if (err != null && mounted) {
      AppSnackBar.error(context, err);
    }
  }

  // Same compact list as trip details; answers stay local in the flow
  // and ride along with the start request (checklist is optional here).
  Future<Either<Failure, List<CustomChecklistItemCompletion>>>
  _saveChecklistItemLocally(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request,
  ) async {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        _flow.setChecklistCheckbox(item.id, request.completed);
      case CustomChecklistItemType.photo:
        final path = request.photoPath;
        if (request.completed && path != null && path.isNotEmpty) {
          _flow.setChecklistPhoto(
            id: item.id,
            path: path,
            source: EvidenceCaptureSource.camera,
          );
        } else {
          _flow.checklistPhotoPaths.remove(item.id);
          setState(() {});
        }
      case CustomChecklistItemType.number:
        _flow.setChecklistNumber(
          item.id,
          request.completed ? '${request.value ?? ''}' : '',
        );
        setState(() {});
      case CustomChecklistItemType.text:
        _flow.setChecklistText(
          item.id,
          request.completed ? '${request.value ?? ''}' : '',
        );
        setState(() {});
    }
    return Right(_flow.customChecklistItems ?? const []);
  }

  Future<void> _submitStart() async {
    final reading = double.tryParse(_odometerController.text.trim());
    if (reading == null) {
      AppSnackBar.error(context, 'Enter a valid odometer reading');
      return;
    }
    _flow.startOdometerReading = reading;
    if (!_flow.canAdvanceFromStartOdometer) {
      AppSnackBar.error(context, 'Capture the start odometer photo');
      return;
    }
    final selfieKey = _flow.startSelfieObjectKey?.trim();
    if (selfieKey == null || selfieKey.isEmpty) {
      AppSnackBar.error(context, 'Upload a start selfie first');
      return;
    }

    showTripProcessingDialog(
      context,
      title: TripsStrings.startingTripTitle,
      subtitle: TripsStrings.startingTripSubtitle,
    );

    final gps = await (widget.deviceLocation ?? TripsInjector.deviceLocation())
        .currentPosition();
    final request = StartTripRequest(
      selfiePath: selfieKey,
      startOdometerReading: reading,
      startOdometerPhotoPath: _flow.startOdometerPhotoPath!,
      vehiclePhotos: _flow.vehiclePhotos,
      secondaryVehiclePhotos: _flow.secondaryVehiclePhotos,
      handoverChecklist: _flow.handoverChecklist,
      customChecklistItems: _flow.customChecklistItems,
      location: gps.location,
      legIndex: widget.trip.parentTripId != null ? widget.trip.legIndex : null,
    );

    final started = await _actions.startTrip(
      trip: widget.trip,
      request: request,
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;

    started.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (trip) => Navigator.of(context).pop(trip),
    );
  }

  String get _title {
    return switch (_flow.step) {
      TripEvidenceFlowStep.startSelfie => TripsStrings.startSelfieTitle,
      TripEvidenceFlowStep.preTripPhotos => TripsStrings.preTripPhotosTitle,
      _ => TripsStrings.startOdometerTitle,
    };
  }

  String get _bottomLabel {
    return switch (_flow.step) {
      TripEvidenceFlowStep.startSelfie => TripsStrings.selfieConsentProceed,
      TripEvidenceFlowStep.preTripPhotos => TripsStrings.continueLabel,
      _ => TripsStrings.startTrip,
    };
  }

  static const _startSteps = <TripEvidenceFlowStep>{
    TripEvidenceFlowStep.startSelfie,
    TripEvidenceFlowStep.preTripPhotos,
    TripEvidenceFlowStep.startOdometer,
  };

  List<TripEvidenceFlowStep> get _wizardSteps =>
      _flow.plan.steps.where(_startSteps.contains).toList(growable: false);

  int get _stepIndex {
    final idx = _wizardSteps.indexOf(_flow.step);
    return idx < 0 ? 1 : idx + 1;
  }

  double get _stepProgress {
    final steps = _wizardSteps;
    if (steps.isEmpty) return 0;
    final idx = steps.indexOf(_flow.step);
    if (idx < 0) return 0;
    return (idx + 1) / steps.length;
  }

  Future<void> _onBottomPressed() async {
    switch (_flow.step) {
      case TripEvidenceFlowStep.startSelfie:
        await _captureAndUploadStartSelfie();
        return;
      case TripEvidenceFlowStep.preTripPhotos:
        if (!_flow.canAdvanceFromPreTrip) {
          AppSnackBar.error(context, TripsStrings.completePreTripEvidence);
          return;
        }
        _flow.advance();
        return;
      case TripEvidenceFlowStep.startOdometer:
        await _submitStart();
        return;
      default:
        return;
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (!_handleBack()) {
          Navigator.of(context).pop();
        }
      },
      child: ListenableBuilder(
        listenable: _flow,
        builder: (context, _) {
          final step = _flow.step;
          return Scaffold(
            backgroundColor: AppColors.bg,
            appBar: AppBar(
              leading: IconButton(
                icon: const Icon(Icons.arrow_back_ios_new_rounded),
                onPressed: () {
                  if (!_handleBack()) {
                    Navigator.of(context).pop();
                  }
                },
              ),
              title: Text(_title, style: AppTextStyles.titleMedium()),
            ),
            body: ListView(
              padding: const EdgeInsets.all(AppDimensions.space16),
              children: [
                TripEvidenceStepHeader(
                  stepIndex: _stepIndex,
                  stepCount: _wizardSteps.length,
                  progress: _stepProgress,
                ),
                if (step == TripEvidenceFlowStep.startSelfie) ..._selfieBody(),
                if (step == TripEvidenceFlowStep.preTripPhotos)
                  ..._preTripBody(),
                if (step == TripEvidenceFlowStep.startOdometer)
                  ..._odometerBody(),
              ],
            ),
            bottomNavigationBar: PrimaryBottomBar(
              label: _bottomLabel,
              onPressed: _onBottomPressed,
            ),
          );
        },
      ),
    );
  }

  List<Widget> _selfieBody() {
    final uploaded = _flow.canAdvanceFromStartSelfie;
    return [
      Text(
        TripsStrings.startSelfieSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      TripEvidenceSelfieCard(
        captured: uploaded,
        onTap: () => _captureAndUploadStartSelfie(retake: uploaded),
      ),
    ];
  }

  List<Widget> _preTripBody() {
    final reqs = _flow.requirements;
    final hasAnyPhoto =
        reqs.requiresVehiclePhotos ||
        reqs.requiresSecondaryVehiclePhotos ||
        reqs.startEvidenceTypes.contains(TripEvidenceType.customStep);
    return [
      Text(
        hasAnyPhoto
            ? TripsStrings.preTripPhotosSubtitle
            : TripsStrings.customChecklistSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      if (reqs.requiresVehiclePhotos) ...[
        Text(
          TripsStrings.vehiclePhotosTitle,
          style: AppTextStyles.titleSmall(),
        ),
        const SizedBox(height: AppDimensions.space8),
        _photoGrid(const ['front', 'back', 'left', 'right']),
        const SizedBox(height: AppDimensions.space16),
      ],
      if (reqs.requiresSecondaryVehiclePhotos) ...[
        Text(
          TripsStrings.secondaryVehiclePhotosTitle,
          style: AppTextStyles.titleSmall(),
        ),
        const SizedBox(height: AppDimensions.space8),
        _photoGrid(const [
          'secondaryFront',
          'secondaryBack',
          'secondaryLeft',
          'secondaryRight',
        ]),
        const SizedBox(height: AppDimensions.space16),
      ],
      if (reqs.requiresHandoverChecklist)
        AppSurfaceCard(
          padding: EdgeInsets.zero,
          child: CheckboxListTile(
            value: _flow.keyHandoverConfirmed,
            onChanged: (v) {
              _flow.keyHandoverConfirmed = v ?? false;
              setState(() {});
            },
            activeColor: AppColors.primary,
            title: Text(
              TripsStrings.keyHandoverConfirm,
              style: AppTextStyles.bodyMedium(),
            ),
            controlAffinity: ListTileControlAffinity.leading,
          ),
        ),
      if (reqs.requiresCustomChecklist) ...[
        const SizedBox(height: AppDimensions.space16),
        OngoingCustomChecklistSection(
          // Reflect flow-local answers (not yet sent to the server).
          trip: widget.trip.copyWith(
            customChecklistItems: _flow.customChecklistItems ?? const [],
          ),
          capturePhoto: (_) => _pickCameraPhoto(),
          onSave: _saveChecklistItemLocally,
        ),
      ],
    ];
  }

  List<Widget> _odometerBody() {
    return [
      Text(
        TripsStrings.startOdometerSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      Text(
        TripsStrings.odometerReadingLabel,
        style: AppTextStyles.fieldLabel(),
      ),
      const SizedBox(height: AppDimensions.space8),
      AppTextField(
        controller: _odometerController,
        hintText: '0.0',
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: [
          FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}')),
        ],
        onChanged: (value) {
          // Local only — do not notify flow listeners while typing.
          _flow.startOdometerReading = double.tryParse(value);
        },
      ),
      const SizedBox(height: AppDimensions.space16),
      EvidencePhotoSlot(
        label: TripsStrings.odometerPhotoLabel,
        imagePath: _flow.startOdometerPhotoPath,
        onTap: () => _captureSlot('startOdometer'),
        onRetake: () => _captureSlot('startOdometer'),
      ),
    ];
  }

  Widget _photoGrid(List<String> slots) {
    return Wrap(
      spacing: AppDimensions.space8,
      runSpacing: AppDimensions.space8,
      children: [
        for (final slot in slots)
          SizedBox(
            width: (MediaQuery.sizeOf(context).width - 48) / 2,
            child: EvidencePhotoSlot(
              label: _slotLabel(slot),
              imagePath: _pathFor(slot),
              onTap: () => _captureSlot(slot),
              onRetake: () => _captureSlot(slot),
            ),
          ),
      ],
    );
  }

  String? _pathFor(String slot) {
    return switch (slot) {
      'front' => _flow.frontPath,
      'back' => _flow.backPath,
      'left' => _flow.leftPath,
      'right' => _flow.rightPath,
      'secondaryFront' => _flow.secondaryFrontPath,
      'secondaryBack' => _flow.secondaryBackPath,
      'secondaryLeft' => _flow.secondaryLeftPath,
      'secondaryRight' => _flow.secondaryRightPath,
      'startOdometer' => _flow.startOdometerPhotoPath,
      'endOdometer' => _flow.endOdometerPhotoPath,
      _ => null,
    };
  }

  String _slotLabel(String slot) {
    return switch (slot) {
      'front' || 'secondaryFront' => TripsStrings.angleFront,
      'back' || 'secondaryBack' => TripsStrings.angleBack,
      'left' || 'secondaryLeft' => TripsStrings.angleLeft,
      'right' || 'secondaryRight' => TripsStrings.angleRight,
      _ => slot,
    };
  }
}
