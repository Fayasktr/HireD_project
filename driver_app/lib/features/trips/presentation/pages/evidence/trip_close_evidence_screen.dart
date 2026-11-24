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
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/discrepancy_explanation_sheet.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// End odometer → optional OTP → close → optional Step 2 explanation modal.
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

  @override
  void initState() {
    super.initState();
    _flow = TripEvidenceFlowController(trip: widget.trip)
      ..goTo(TripEvidenceFlowStep.endOdometer)
      ..startOdometerReading = widget.trip.startOdometerReading;
    _actions = widget.actionsController ?? TripsInjector.tripActionsController();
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

  Future<void> _captureEndOdometer() async {
    final file = await captureTripEvidencePhoto(context);
    if (file == null || !mounted) return;
    _flow.setEvidencePhoto(
      slot: 'endOdometer',
      path: file.path,
      source: EvidenceCaptureSource.camera,
    );
  }

  Future<void> _continueFromEndOdometer() async {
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

    // Device GPS only at start/close — never continuous tracking.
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

    _flow.advance();
    if (_flow.step == TripEvidenceFlowStep.otp) {
      await _runOtpAndClose(location: gps.location);
    } else if (_flow.step == TripEvidenceFlowStep.completed) {
      await _closeWithoutOtp(location: gps.location);
    }
  }

  CloseTripRequest _closeRequest({
    required TripLocation? location,
    String? otp,
  }) {
    return CloseTripRequest(
      endOdometerReading: _flow.endOdometerReading!,
      endOdometerPhotoPath: _flow.endOdometerPhotoPath!,
      otp: otp,
      gpsDistanceKm: _flow.gpsDistanceKm,
      gpsSignalPoor: _gpsSignalPoor,
      location: location,
    );
  }

  Future<void> _runOtpAndClose({required TripLocation? location}) async {
    final label = TripOtpResolution.labelFor(widget.trip) ?? TripsStrings.verifyOtp;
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

  /// Step 2: when close returns `explanationRequired`, collect reason then pop.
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
        // Trip is already closed; still leave with close result.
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          TripsStrings.endOdometerTitle,
          style: AppTextStyles.titleMedium(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppDimensions.space16),
        children: [
          Text(
            TripsStrings.endOdometerSubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space16),
          TextField(
            controller: _odometerController,
            keyboardType:
                const TextInputType.numberWithOptions(decimal: true),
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
            onTap: _captureEndOdometer,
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
        ],
      ),
      bottomNavigationBar: PrimaryBottomBar(
        label: TripsStrings.continueLabel,
        onPressed: _continueFromEndOdometer,
      ),
    );
  }
}
