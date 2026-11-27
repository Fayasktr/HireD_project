import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/end_odometer_input_validation.dart';
import 'package:driver_app/features/trips/domain/services/trip_gps_distance.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/evidence/trip_evidence_camera_capture.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/discrepancy_explanation_sheet.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Close selfie → vehicle photos → end odometer → OTP → close.
class TripCloseEvidenceScreen extends StatefulWidget {
  const TripCloseEvidenceScreen({
    super.key,
    required this.trip,
    this.actionsController,
  });

  final Trip trip;
  final TripActionsController? actionsController;

  @override
  State<TripCloseEvidenceScreen> createState() =>
      _TripCloseEvidenceScreenState();
}

class _TripCloseEvidenceScreenState extends State<TripCloseEvidenceScreen> {
  late final TripEvidenceFlowController _flow;
  late final TripActionsController _actions;
  late final TextEditingController _odometerController;
  bool _gpsSignalPoor = false;
  String? _odometerError;
  bool _isAdvancing = false;

  @override
  void initState() {
    super.initState();
    _actions = widget.actionsController ?? TripsInjector.tripActionsController();
    _flow = TripEvidenceFlowController(trip: widget.trip)
      ..startOdometerReading = widget.trip.startOdometerReading;
    // Jump to first close-phase step (skip start/execution steps in the plan).
    if (_flow.plan.contains(TripEvidenceFlowStep.closeSelfie)) {
      _flow.goTo(TripEvidenceFlowStep.closeSelfie);
    } else if (_flow.plan.contains(TripEvidenceFlowStep.closeVehiclePhotos)) {
      _flow.goTo(TripEvidenceFlowStep.closeVehiclePhotos);
    } else {
      _flow.goTo(TripEvidenceFlowStep.endOdometer);
    }
    if (_actions.hasCloseSelfie(widget.trip)) {
      _flow.closeSelfieVerified = true;
      if (_flow.step == TripEvidenceFlowStep.closeSelfie) {
        _flow.advance();
      }
    }
    _odometerController = TextEditingController();
    _odometerController.addListener(_revalidateOdometerInput);
    _flow.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _odometerController.removeListener(_revalidateOdometerInput);
    _flow.dispose();
    _odometerController.dispose();
    super.dispose();
  }

  void _revalidateOdometerInput() {
    final reading = double.tryParse(_odometerController.text.trim());
    final error = reading == null
        ? null
        : EndOdometerInputValidation.validate(
            endOdometerReading: reading,
            startOdometerReading: widget.trip.startOdometerReading,
            plannedDistanceKm: widget.trip.distanceKm,
          );
    if (error == _odometerError) return;
    setState(() => _odometerError = error);
  }

  Future<void> _captureAndVerifyCloseSelfie() async {
    final selfie = await captureTripSelfie(
      context,
      purpose: TripSelfiePurpose.close,
    );
    if (selfie == null || !mounted) return;

    showTripProcessingDialog(
      context,
      title: TripsStrings.closeSelfieUploading,
      subtitle: TripsStrings.closeProcessingSubtitle,
    );
    final upload = await _actions.verifyCloseSelfie(
      trip: widget.trip,
      selfiePath: selfie.path,
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;

    upload.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) {
        _flow.closeSelfieVerified = true;
        _flow.advance();
        AppSnackBar.success(context, TripsStrings.selfieUploaded);
      },
    );
  }

  Future<void> _captureSlot(String slot) async {
    final file = await captureTripEvidencePhoto(context);
    if (file == null || !mounted) return;
    _flow.setEvidencePhoto(
      slot: slot,
      path: file.path,
      source: EvidenceCaptureSource.camera,
    );
  }

  Future<void> _continueFromEndOdometer() async {
    if (_isAdvancing) return;
    final reading = double.tryParse(_odometerController.text.trim());
    if (reading == null) {
      AppSnackBar.error(context, 'Enter a valid end odometer reading');
      return;
    }
    final odometerError = EndOdometerInputValidation.validate(
      endOdometerReading: reading,
      startOdometerReading: widget.trip.startOdometerReading,
      plannedDistanceKm: widget.trip.distanceKm,
    );
    if (odometerError != null) {
      setState(() => _odometerError = odometerError);
      AppSnackBar.error(context, odometerError);
      return;
    }
    _flow.endOdometerReading = reading;
    if (!_flow.canAdvanceFromEndOdometer) {
      AppSnackBar.error(context, 'Capture the end odometer photo');
      return;
    }

    setState(() => _isAdvancing = true);
    try {
      final gps = await TripsInjector.deviceLocation().currentPosition();
      final gpsDistanceKm = TripGpsDistance.startToEndKm(
        start: widget.trip.startLocation,
        end: gps.location,
      );
      final gpsSignalPoor = gps.gpsSignalPoor ||
          gps.location == null ||
          widget.trip.startLocation == null ||
          gpsDistanceKm == null;
      _flow.gpsDistanceKm = gpsDistanceKm;
      _flow.gpsSignalPoor = gpsSignalPoor;
      _gpsSignalPoor = gpsSignalPoor;

      if (!_flow.advance()) return;
      if (_flow.step == TripEvidenceFlowStep.otp) {
        await _runOtpAndClose(location: gps.location);
      } else if (_flow.step == TripEvidenceFlowStep.completed) {
        await _closeWithoutOtp(location: gps.location);
      }
    } finally {
      if (mounted) setState(() => _isAdvancing = false);
    }
  }

  CloseTripRequest _closeRequest({
    required TripLocation? location,
    String? otp,
  }) {
    return CloseTripRequest(
      endOdometerReading: _flow.endOdometerReading!,
      endOdometerPhotoPath: _flow.endOdometerPhotoPath!,
      vehiclePhotos: _flow.requirements.requiresCloseVehiclePhotos
          ? _flow.vehiclePhotos
          : null,
      otp: otp,
      gpsDistanceKm: _flow.gpsDistanceKm,
      gpsSignalPoor: _gpsSignalPoor,
      location: location,
    );
  }

  Future<void> _runOtpAndClose({required TripLocation? location}) async {
    final label =
        TripOtpResolution.labelFor(widget.trip) ?? TripsStrings.verifyOtp;
    CloseTripResult? closeResult;
    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          title: label,
          subtitle: TripsStrings.otpSubtitleFor(widget.trip),
          supportPhone: widget.trip.contactPhone,
          onVerify: (otp) async {
            final outcome = await _actions.closeTrip(
              trip: widget.trip,
              request: _closeRequest(location: location, otp: otp),
            );
            return outcome.fold(
              (failure) => failure.message.isNotEmpty
                  ? failure.message
                  : 'Incorrect OTP. Please try again.',
              (close) {
                closeResult = close;
                return true;
              },
            );
          },
        ),
      ),
    );
    if (!mounted) return;
    if (verified == true && closeResult != null) {
      await _finishAfterClose(closeResult!);
    }
  }

  Future<void> _closeWithoutOtp({required TripLocation? location}) async {
    showTripProcessingDialog(
      context,
      title: TripsStrings.closingTripTitle,
      subtitle: TripsStrings.closeProcessingSubtitle,
    );
    final outcome = await _actions.closeTrip(
      trip: widget.trip,
      request: _closeRequest(location: location),
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;
    await outcome.fold(
      (failure) async => AppSnackBar.error(context, failure.message),
      (close) => _finishAfterClose(close),
    );
  }

  Future<void> _finishAfterClose(CloseTripResult close) async {
    if (close.explanationRequired) {
      final explanation = await DiscrepancyExplanationSheet.show(
        context,
        discrepancyPercent: close.discrepancyPercent,
        odometerDistanceKm: close.odometerDistanceKm,
        gpsDistanceKm: close.gpsDistanceKm,
      );
      if (!mounted) return;
      if (explanation == null || explanation.trim().isEmpty) {
        Navigator.of(context).pop(close);
        return;
      }

      showTripProcessingDialog(
        context,
        title: TripsStrings.submittingExplanationTitle,
        subtitle: TripsStrings.closeProcessingSubtitle,
      );
      final submit = await _actions.submitDiscrepancyExplanation(
        tripId: widget.trip.id,
        driverExplanation: explanation,
      );
      if (mounted) {
        Navigator.of(context, rootNavigator: true).pop();
      }
      if (!mounted) return;
      submit.fold(
        (failure) => AppSnackBar.error(context, failure.message),
        (_) => AppSnackBar.success(context, TripsStrings.explanationSubmitted),
      );
    }

    if (!mounted) return;
    Navigator.of(context).pop(close);
  }

  String get _title {
    return switch (_flow.step) {
      TripEvidenceFlowStep.closeSelfie => TripsStrings.closeSelfieTitle,
      TripEvidenceFlowStep.closeVehiclePhotos =>
        TripsStrings.closeVehiclePhotosTitle,
      _ => TripsStrings.endOdometerTitle,
    };
  }

  String get _bottomLabel {
    return switch (_flow.step) {
      TripEvidenceFlowStep.closeSelfie => TripsStrings.selfieConsentProceed,
      TripEvidenceFlowStep.closeVehiclePhotos => TripsStrings.continueLabel,
      _ => TripsStrings.continueLabel,
    };
  }

  Future<void> _onBottomPressed() async {
    if (_isAdvancing) return;
    switch (_flow.step) {
      case TripEvidenceFlowStep.closeSelfie:
        await _captureAndVerifyCloseSelfie();
        return;
      case TripEvidenceFlowStep.closeVehiclePhotos:
        if (!_flow.canAdvanceFromCloseVehiclePhotos) {
          AppSnackBar.error(context, TripsStrings.completePreTripEvidence);
          return;
        }
        _flow.advance();
        return;
      case TripEvidenceFlowStep.endOdometer:
        await _continueFromEndOdometer();
        return;
      default:
        return;
    }
  }

  @override
  Widget build(BuildContext context) {
    final step = _flow.step;
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(_title, style: AppTextStyles.titleMedium()),
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppDimensions.space16),
        children: [
          if (step == TripEvidenceFlowStep.closeSelfie) ..._selfieBody(),
          if (step == TripEvidenceFlowStep.closeVehiclePhotos)
            ..._vehicleBody(),
          if (step == TripEvidenceFlowStep.endOdometer) ..._odometerBody(),
        ],
      ),
      bottomNavigationBar: PrimaryBottomBar(
        label: _bottomLabel,
        onPressed: _onBottomPressed,
        enabled: !_isAdvancing,
        isLoading: _isAdvancing,
      ),
    );
  }

  List<Widget> _selfieBody() {
    final verified = _flow.closeSelfieVerified;
    return [
      Text(
        TripsStrings.closeSelfieSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      TripSurfaceCard(
        onTap: _captureAndVerifyCloseSelfie,
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Row(
            children: [
              Icon(
                verified ? Icons.check_circle : Icons.camera_front_outlined,
                color: verified ? AppColors.success : AppColors.info,
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Text(
                  verified
                      ? TripsStrings.selfieUploaded
                      : TripsStrings.selfieConsentProceed,
                  style: AppTextStyles.bodyMedium(),
                ),
              ),
            ],
          ),
        ),
      ),
    ];
  }

  List<Widget> _vehicleBody() {
    return [
      Text(
        TripsStrings.closeVehiclePhotosSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      Text(TripsStrings.vehiclePhotosTitle, style: AppTextStyles.titleSmall()),
      const SizedBox(height: AppDimensions.space8),
      _photoGrid(const ['front', 'back', 'left', 'right']),
    ];
  }

  List<Widget> _odometerBody() {
    return [
      Text(
        TripsStrings.endOdometerSubtitle,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
      ),
      const SizedBox(height: AppDimensions.space16),
      TextField(
        controller: _odometerController,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: [
          FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}')),
        ],
        decoration: InputDecoration(
          labelText: TripsStrings.odometerReadingLabel,
          errorText: _odometerError,
          errorMaxLines: 3,
        ),
      ),
      const SizedBox(height: AppDimensions.space16),
      TripSurfaceCard(
        onTap: () => _captureSlot('endOdometer'),
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Row(
            children: [
              Icon(
                _flow.endOdometerPhotoPath == null
                    ? Icons.photo_camera_outlined
                    : Icons.check_circle,
                color: _flow.endOdometerPhotoPath == null
                    ? AppColors.info
                    : AppColors.success,
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Text(
                  _flow.endOdometerPhotoPath == null
                      ? TripsStrings.tapToCapture
                      : TripsStrings.photoCaptured,
                  style: AppTextStyles.bodyMedium(),
                ),
              ),
            ],
          ),
        ),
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
            child: _photoTile(
              label: _slotLabel(slot),
              path: _pathFor(slot),
              onTap: () => _captureSlot(slot),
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
      'endOdometer' => _flow.endOdometerPhotoPath,
      _ => null,
    };
  }

  String _slotLabel(String slot) {
    return switch (slot) {
      'front' => TripsStrings.angleFront,
      'back' => TripsStrings.angleBack,
      'left' => TripsStrings.angleLeft,
      'right' => TripsStrings.angleRight,
      _ => slot,
    };
  }

  Widget _photoTile({
    required String label,
    required String? path,
    required VoidCallback onTap,
  }) {
    final captured = path != null && path.isNotEmpty;
    return TripSurfaceCard(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Column(
          children: [
            Icon(
              captured ? Icons.check_circle : Icons.photo_camera_outlined,
              color: captured ? AppColors.success : AppColors.info,
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              label,
              textAlign: TextAlign.center,
              style: AppTextStyles.caption(fontWeight: FontWeight.w600),
            ),
            Text(
              captured ? TripsStrings.photoCaptured : TripsStrings.tapToCapture,
              style: AppTextStyles.caption(color: AppColors.textMuted),
            ),
          ],
        ),
      ),
    );
  }
}
