import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/evidence/trip_evidence_camera_capture.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_selfie_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_step_header.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Start selfie → pre-trip photos → start odometer → start API.
class TripStartEvidenceScreen extends StatefulWidget {
  const TripStartEvidenceScreen({
    super.key,
    required this.trip,
    this.actionsController,
  });

  final Trip trip;
  final TripActionsController? actionsController;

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
    _actions = widget.actionsController ?? TripsInjector.tripActionsController();
    _odometerController = TextEditingController();
  }

  @override
  void dispose() {
    _flow.dispose();
    _odometerController.dispose();
    super.dispose();
  }

  Future<void> _captureAndUploadStartSelfie() async {
    final selfie = await captureTripSelfie(
      context,
      purpose: TripSelfiePurpose.start,
    );
    if (selfie == null || !mounted) return;

    showTripProcessingDialog(
      context,
      title: TripsStrings.closeSelfieUploading,
      subtitle: TripsStrings.startingTripSubtitle,
    );
    final uploaded = await _actions.uploadStartSelfie(
      trip: widget.trip,
      localPath: selfie.path,
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;

    uploaded.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (objectKey) {
        _flow.startSelfieObjectKey = objectKey;
        _flow.advance();
        AppSnackBar.success(context, TripsStrings.selfieUploaded);
      },
    );
  }

  Future<void> _captureSlot(String slot) async {
    final file = await captureTripEvidencePhoto(context);
    if (file == null || !mounted) return;
    final err = _flow.setEvidencePhoto(
      slot: slot,
      path: file.path,
      source: EvidenceCaptureSource.camera,
    );
    if (err != null && mounted) {
      AppSnackBar.error(context, err);
    }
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

    final gps = await TripsInjector.deviceLocation().currentPosition();
    final request = StartTripRequest(
      selfiePath: selfieKey,
      startOdometerReading: reading,
      startOdometerPhotoPath: _flow.startOdometerPhotoPath!,
      vehiclePhotos: _flow.vehiclePhotos,
      secondaryVehiclePhotos: _flow.secondaryVehiclePhotos,
      handoverChecklist: _flow.handoverChecklist,
      customChecklistItems: _flow.customChecklistItems,
      location: gps.location,
    );

    final started = await _actions.startTrip(trip: widget.trip, request: request);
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
    return ListenableBuilder(
      listenable: _flow,
      builder: (context, _) {
        final step = _flow.step;
        return Scaffold(
          backgroundColor: AppColors.bg,
          appBar: AppBar(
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
          if (step == TripEvidenceFlowStep.preTripPhotos) ..._preTripBody(),
          if (step == TripEvidenceFlowStep.startOdometer) ..._odometerBody(),
        ],
      ),
          bottomNavigationBar: PrimaryBottomBar(
            label: _bottomLabel,
            onPressed: _onBottomPressed,
          ),
        );
      },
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
        onTap: _captureAndUploadStartSelfie,
      ),
    ];
  }

  List<Widget> _preTripBody() {
    final reqs = _flow.requirements;
    return [
      Text(
        TripsStrings.preTripPhotosSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      if (reqs.requiresVehiclePhotos) ...[
        Text(TripsStrings.vehiclePhotosTitle, style: AppTextStyles.titleSmall()),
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
        Text(TripsStrings.customChecklistTitle, style: AppTextStyles.titleSmall()),
        const SizedBox(height: AppDimensions.space8),
        AppSurfaceCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (final item in widget.trip.customChecklistConfig ?? const [])
                CheckboxListTile(
                  value: _flow.checklistCompletions[item.id] ?? false,
                  onChanged: (v) {
                    _flow.checklistCompletions[item.id] = v ?? false;
                    setState(() {});
                  },
                  activeColor: AppColors.primary,
                  title: Text(
                    item.required ? '${item.label} *' : item.label,
                    style: AppTextStyles.bodyMedium(),
                  ),
                  controlAffinity: ListTileControlAffinity.leading,
                ),
            ],
          ),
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
