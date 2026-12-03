import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/end_odometer_input_validation.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/domain/services/trip_gps_distance.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/evidence/trip_evidence_camera_capture.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/discrepancy_explanation_sheet.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_selfie_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/evidence/trip_evidence_step_header.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Close selfie → vehicle photos → end odometer → OTP → close.
class TripCloseEvidenceScreen extends StatefulWidget {
  const TripCloseEvidenceScreen({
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
  State<TripCloseEvidenceScreen> createState() =>
      _TripCloseEvidenceScreenState();
}

class _TripCloseEvidenceScreenState extends State<TripCloseEvidenceScreen> {
  late final TripEvidenceFlowController _flow;
  late final TripActionsController _actions;
  late final TextEditingController _odometerController;
  final ValueNotifier<String?> _odometerError = ValueNotifier<String?>(null);
  bool _gpsSignalPoor = false;
  bool _isAdvancing = false;
  bool _otpEmailRequested = false;
  ChecklistIncompleteFailure? _pendingChecklistFailure;
  bool _pendingConflict = false;

  @override
  void initState() {
    super.initState();
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _flow = TripEvidenceFlowController(trip: widget.trip)
      ..startOdometerReading = widget.trip.startOdometerReading;
    final draft = _actions.evidenceDraftFor(
      _actions.draftScopeFor(widget.trip),
      phase: 'close',
    );
    if (draft != null) {
      draft.applyTo(_flow);
    }
    _odometerController = TextEditingController(
      text: _flow.endOdometerReading?.toString() ?? '',
    );
    _odometerController.addListener(_revalidateOdometerInput);

    final progress = widget.trip.closureProgress;
    final resumeAtOtp =
        (progress?.canResumeAtOtp ?? false) ||
        _actions.hasClosureEvidence(widget.trip);
    final resumeReadyToClose = progress?.isReadyToClose ?? false;

    if (resumeReadyToClose) {
      _flow.closeSelfieVerified = true;
      _flow.goTo(TripEvidenceFlowStep.completed);
      _flow.addListener(_persistDraft);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _resumeReadyToClose();
      });
      return;
    }

    if (resumeAtOtp) {
      _flow.closeSelfieVerified = true;
      _flow.goTo(TripEvidenceFlowStep.completed);
      _flow.addListener(_persistDraft);
      if (TripOtpResolution.isRequired(widget.trip)) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          _resumeAtOtp(
            requestEmail: progress?.nextStep == ClosureNextStep.requestOtp,
          );
        });
      } else {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          _resumeReadyToClose();
        });
      }
      return;
    }

    // Restore draft step when present; otherwise first close-phase step.
    if (draft == null || !_closeSteps.contains(_flow.step)) {
      if (_flow.plan.contains(TripEvidenceFlowStep.closeSelfie)) {
        _flow.goTo(TripEvidenceFlowStep.closeSelfie);
      } else if (_flow.plan.contains(TripEvidenceFlowStep.closeVehiclePhotos)) {
        _flow.goTo(TripEvidenceFlowStep.closeVehiclePhotos);
      } else {
        _flow.goTo(TripEvidenceFlowStep.endOdometer);
      }
    }
    if (_actions.hasCloseSelfie(widget.trip)) {
      _flow.closeSelfieVerified = true;
    }
    // Selfie already verified (server or draft): skip its step.
    if (_flow.step == TripEvidenceFlowStep.closeSelfie &&
        _flow.canAdvanceFromCloseSelfie) {
      _flow.advance();
    }
    _flow.addListener(_persistDraft);
  }

  void _persistDraft() {
    _actions.saveEvidenceDraft(
      _actions.draftScopeFor(widget.trip),
      _flow,
      phase: 'close',
    );
  }

  bool _handleBack() {
    return _flow.retreatWithin(_wizardSteps);
  }

  @override
  void dispose() {
    _persistDraft();
    _flow.removeListener(_persistDraft);
    _odometerController.removeListener(_revalidateOdometerInput);
    _odometerError.dispose();
    _flow.dispose();
    _odometerController.dispose();
    super.dispose();
  }

  void _revalidateOdometerInput() {
    final reading = double.tryParse(_odometerController.text.trim());
    // Keep the typed reading in the draft so leaving/reopening keeps it.
    _flow.endOdometerReading = reading;
    _persistDraft();
    final error = reading == null
        ? null
        : EndOdometerInputValidation.validate(
            endOdometerReading: reading,
            startOdometerReading: widget.trip.startOdometerReading,
          );
    if (error == _odometerError.value) return;
    _odometerError.value = error;
  }

  Future<void> _captureAndVerifyCloseSelfie({bool retake = false}) async {
    // Already verified (e.g. after stepping back): just move forward.
    if (!retake && _flow.canAdvanceFromCloseSelfie) {
      _flow.advance();
      return;
    }
    final selfiePath = widget.captureSelfie != null
        ? await widget.captureSelfie!(context)
        : (await captureTripSelfie(
            context,
            purpose: TripSelfiePurpose.close,
          ))?.path;
    if (selfiePath == null || !mounted) return;

    showTripProcessingDialog(
      context,
      title: TripsStrings.closeSelfieUploading,
      subtitle: TripsStrings.closeProcessingSubtitle,
    );
    final upload = await _actions.verifyCloseSelfie(
      trip: widget.trip,
      selfiePath: selfiePath,
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;

    upload.fold((failure) => AppSnackBar.error(context, failure.message), (_) {
      _flow.closeSelfieVerified = true;
      _flow.advance();
      AppSnackBar.success(context, TripsStrings.selfieUploaded);
    });
  }

  Future<void> _captureSlot(String slot) async {
    final path = widget.capturePhoto != null
        ? await widget.capturePhoto!(context)
        : (await captureTripEvidencePhoto(context))?.path;
    if (path == null || !mounted) return;
    _flow.setEvidencePhoto(
      slot: slot,
      path: path,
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
    );
    if (odometerError != null) {
      _odometerError.value = odometerError;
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
      final gps =
          await (widget.deviceLocation ?? TripsInjector.deviceLocation())
              .currentPosition();
      final gpsDistanceKm = TripGpsDistance.startToEndKm(
        start: widget.trip.startLocation,
        end: gps.location,
      );
      // Missing server startLocation only means no GPS distance; it is not
      // poor device signal (backend must return startLocation to re-enable).
      final gpsSignalPoor = gps.gpsSignalPoor || gps.location == null;
      _flow.gpsDistanceKm = gpsDistanceKm;
      _flow.gpsSignalPoor = gpsSignalPoor;
      _gpsSignalPoor = gpsSignalPoor;

      final evidenceRequest = _closeRequest(location: gps.location);
      if (!mounted) return;
      if (_actions.submitClosureEvidenceUseCase != null) {
        showTripProcessingDialog(
          context,
          title: TripsStrings.savingEvidenceTitle,
          subtitle: TripsStrings.closeProcessingSubtitle,
        );
        final saved = await _actions.submitClosureEvidence(
          trip: widget.trip,
          request: evidenceRequest,
        );
        if (mounted) {
          Navigator.of(context, rootNavigator: true).pop();
        }
        if (!mounted) return;
        final saveError = saved.fold((f) => f.message, (_) => null);
        if (saveError != null) {
          AppSnackBar.error(context, saveError);
          return;
        }
        // Evidence is persisted server-side. Stop on the saved screen so the
        // driver can leave/resume without re-uploading; OTP is a next tap.
        _flow.goTo(TripEvidenceFlowStep.completed);
        AppSnackBar.success(context, TripsStrings.closureEvidenceSavedTitle);
        return;
      }

      if (!_flow.advance()) return;
      if (_flow.step == TripEvidenceFlowStep.otp) {
        await _runOtpAndClose(location: gps.location, staged: false);
      } else if (_flow.step == TripEvidenceFlowStep.completed) {
        await _closeWithoutOtp(location: gps.location, staged: false);
      }
    } finally {
      if (mounted) setState(() => _isAdvancing = false);
    }
  }

  Future<void> _resumeAtOtp({required bool requestEmail}) async {
    await _requestOtpAndOpenScreen(requestEmail: requestEmail);
  }

  Future<void> _resumeReadyToClose() async {
    await _closeStagedWithoutOtp();
  }

  Future<void> _requestOtpAndOpenScreen({required bool requestEmail}) async {
    String? infoMessage;
    if (requestEmail && _actions.requestClosureOtpUseCase != null) {
      showTripProcessingDialog(
        context,
        title: TripsStrings.requestingOtpTitle,
        subtitle: TripsStrings.closeProcessingSubtitle,
      );
      final dispatch = await _actions.requestClosureOtp(trip: widget.trip);
      if (mounted) {
        Navigator.of(context, rootNavigator: true).pop();
      }
      if (!mounted) return;
      _otpEmailRequested = true;
      // Shown inline on the OTP screen, not as a floating snackbar over Verify.
      infoMessage = dispatch.fold(
        (_) => TripsStrings.otpEmailFallbackHint,
        (result) => switch (result.status) {
          ClosureEmailStatus.unavailable =>
            TripsStrings.otpEmailUnavailableHint,
          ClosureEmailStatus.notRequired =>
            TripsStrings.otpEmailUnavailableHint,
          ClosureEmailStatus.failed => TripsStrings.otpEmailFallbackHint,
          _ => TripsStrings.otpEmailSent,
        },
      );
    }
    await _runOtpAndClose(
      location: null,
      staged: true,
      infoMessage: infoMessage,
    );
  }

  Future<void> _closeStagedWithoutOtp() async {
    await _closeWithoutOtp(location: null, staged: true);
  }

  void _handleResendOtpEmail() {
    if (_actions.requestClosureOtpUseCase == null) return;
    _actions.requestClosureOtp(trip: widget.trip).then((dispatch) {
      if (!mounted) return;
      dispatch.fold(
        (failure) => AppSnackBar.error(context, failure.message),
        (_) => AppSnackBar.success(context, TripsStrings.otpEmailSent),
      );
    });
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
      legIndex: widget.trip.parentTripId != null ? widget.trip.legIndex : null,
    );
  }

  Future<void> _runOtpAndClose({
    required TripLocation? location,
    required bool staged,
    String? infoMessage,
  }) async {
    final label =
        TripOtpResolution.labelFor(widget.trip) ?? TripsStrings.verifyOtp;
    CloseTripResult? closeResult;
    _pendingChecklistFailure = null;
    _pendingConflict = false;
    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          title: label,
          subtitle: TripsStrings.otpSubtitleFor(widget.trip),
          infoMessage: infoMessage,
          supportPhone: widget.trip.contactPhone,
          onResend: staged && _actions.requestClosureOtpUseCase != null
              ? _handleResendOtpEmail
              : null,
          onVerify: (otp) async {
            final outcome = await _actions.closeTrip(
              trip: widget.trip,
              request: staged
                  ? CloseTripRequest.stagedClose(otp: otp)
                  : _closeRequest(location: location, otp: otp),
            );
            return outcome.fold(
              (failure) {
                if (failure is ChecklistIncompleteFailure) {
                  _pendingChecklistFailure = failure;
                } else if (failure is ConflictFailure) {
                  _pendingConflict = true;
                }
                return failure.message.isNotEmpty
                    ? failure.message
                    : 'Incorrect OTP. Please try again.';
              },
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
      return;
    }
    final checklistFailure = _pendingChecklistFailure;
    if (checklistFailure != null) {
      _pendingChecklistFailure = null;
      AppSnackBar.error(
        context,
        checklistFailure.missingItems.isEmpty
            ? checklistFailure.message
            : TripsStrings.checklistRequiredMissing(
                checklistFailure.missingItems
                    .map((e) => e.label)
                    .toList(growable: false),
              ),
      );
      Navigator.of(context).pop();
      return;
    }
    if (_pendingConflict) {
      _pendingConflict = false;
      AppSnackBar.error(context, TripsStrings.checklistChangedReloadHint);
      Navigator.of(context).pop();
    }
    // Otherwise stay on the saved-evidence screen; driver can retry or leave.
  }

  Future<void> _closeWithoutOtp({
    required TripLocation? location,
    required bool staged,
  }) async {
    showTripProcessingDialog(
      context,
      title: TripsStrings.closingTripTitle,
      subtitle: TripsStrings.closeProcessingSubtitle,
    );
    final outcome = await _actions.closeTrip(
      trip: widget.trip,
      request: staged
          ? const CloseTripRequest.stagedClose()
          : _closeRequest(location: location),
    );
    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;
    await outcome.fold((failure) async {
      if (failure is ChecklistIncompleteFailure) {
        AppSnackBar.error(
          context,
          failure.missingItems.isEmpty
              ? failure.message
              : TripsStrings.checklistRequiredMissing(
                  failure.missingItems
                      .map((e) => e.label)
                      .toList(growable: false),
                ),
        );
        if (mounted) Navigator.of(context).pop();
        return;
      }
      if (failure is ConflictFailure) {
        AppSnackBar.error(context, TripsStrings.checklistChangedReloadHint);
        if (mounted) Navigator.of(context).pop();
        return;
      }
      AppSnackBar.error(context, failure.message);
    }, (close) => _finishAfterClose(close));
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

  static const _closeSteps = <TripEvidenceFlowStep>{
    TripEvidenceFlowStep.closeSelfie,
    TripEvidenceFlowStep.closeVehiclePhotos,
    TripEvidenceFlowStep.endOdometer,
  };

  List<TripEvidenceFlowStep> get _wizardSteps =>
      _flow.plan.steps.where(_closeSteps.contains).toList(growable: false);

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

  bool get _otpRequiredForClose => TripOtpResolution.isRequired(widget.trip);

  Future<void> _onSavedBottomPressed() async {
    if (_otpRequiredForClose) {
      await _requestOtpAndOpenScreen(requestEmail: !_otpEmailRequested);
    } else {
      await _closeStagedWithoutOtp();
    }
  }

  List<Widget> _savedBody() {
    return [
      const Icon(
        Icons.check_circle_rounded,
        size: 56,
        color: AppColors.success,
      ),
      const SizedBox(height: AppDimensions.space16),
      Text(
        TripsStrings.closureEvidenceSavedTitle,
        style: AppTextStyles.titleLarge(),
        textAlign: TextAlign.center,
      ),
      const SizedBox(height: AppDimensions.space8),
      Text(
        TripsStrings.closureEvidenceSavedBody,
        style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        textAlign: TextAlign.center,
      ),
      if (widget.trip.missingRequiredChecklistItems.isNotEmpty) ...[
        const SizedBox(height: AppDimensions.space16),
        Text(
          TripsStrings.checklistRequiredMissing(
            widget.trip.missingRequiredChecklistItems
                .map((e) => e.label)
                .toList(growable: false),
          ),
          style: AppTextStyles.bodyMedium(color: AppColors.warningText),
          textAlign: TextAlign.center,
        ),
      ],
    ];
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
          if (step == TripEvidenceFlowStep.otp ||
              step == TripEvidenceFlowStep.completed) {
            return Scaffold(
              backgroundColor: AppColors.bg,
              appBar: AppBar(
                title: Text(
                  TripsStrings.closeTrip,
                  style: AppTextStyles.titleMedium(),
                ),
              ),
              body: ListView(
                padding: const EdgeInsets.all(AppDimensions.space16),
                children: _savedBody(),
              ),
              bottomNavigationBar: PrimaryBottomBar(
                label: _otpRequiredForClose
                    ? TripsStrings.verifyOtpToClose
                    : TripsStrings.completeClosure,
                onPressed: () {
                  if (!_isAdvancing) _onSavedBottomPressed();
                },
                enabled: !_isAdvancing,
                isLoading: _isAdvancing,
              ),
            );
          }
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
                if (step == TripEvidenceFlowStep.closeSelfie) ..._selfieBody(),
                if (step == TripEvidenceFlowStep.closeVehiclePhotos)
                  ..._vehicleBody(),
                if (step == TripEvidenceFlowStep.endOdometer)
                  ..._odometerBody(),
              ],
            ),
            bottomNavigationBar: PrimaryBottomBar(
              label: _bottomLabel,
              onPressed: _onBottomPressed,
              enabled: !_isAdvancing,
              isLoading: _isAdvancing,
            ),
          );
        },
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
      TripEvidenceSelfieCard(
        captured: verified,
        onTap: () => _captureAndVerifyCloseSelfie(retake: verified),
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
      Text(
        TripsStrings.odometerReadingLabel,
        style: AppTextStyles.fieldLabel(),
      ),
      if (widget.trip.startOdometerReading != null) ...[
        const SizedBox(height: AppDimensions.space4),
        Text(
          TripsStrings.startingReading(widget.trip.startOdometerReading!),
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
      ],
      const SizedBox(height: AppDimensions.space8),
      AppTextField(
        controller: _odometerController,
        hintText: '0.0',
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: [
          FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}')),
        ],
      ),
      ValueListenableBuilder<String?>(
        valueListenable: _odometerError,
        builder: (context, error, _) {
          if (error == null || error.isEmpty) {
            return const SizedBox.shrink();
          }
          return Padding(
            padding: const EdgeInsets.only(top: AppDimensions.space8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.error_outline_rounded,
                  size: AppDimensions.iconSm,
                  color: AppColors.errorText,
                ),
                const SizedBox(width: AppDimensions.space8),
                Expanded(
                  child: Text(error, style: AppTextStyles.errorCaption()),
                ),
              ],
            ),
          );
        },
      ),
      const SizedBox(height: AppDimensions.space16),
      ListenableBuilder(
        listenable: _flow,
        builder: (context, _) => EvidencePhotoSlot(
          label: TripsStrings.odometerPhotoLabel,
          imagePath: _flow.endOdometerPhotoPath,
          onTap: () => _captureSlot('endOdometer'),
          onRetake: () => _captureSlot('endOdometer'),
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
}
