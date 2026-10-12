import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/trips/data/trip_dummy_data.dart';
import 'package:driver_app/features/trips/data/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/selfie/selfie_preview_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_modals/starting_trip_screen.dart';
import 'package:driver_app/features/trips/presentation/utils/trip_launchers.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_contact_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_map_preview.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_route_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

/// Trip details — map, route, contact, and status-driven actions.
class TripDetailsScreen extends StatefulWidget {
  const TripDetailsScreen({
    super.key,
    required this.trip,
    required this.onTripUpdated,
  });

  final TripUiModel trip;
  final ValueChanged<TripUiModel> onTripUpdated;

  @override
  State<TripDetailsScreen> createState() => _TripDetailsScreenState();
}

class _TripDetailsScreenState extends State<TripDetailsScreen> {
  late TripUiModel _trip;

  @override
  void initState() {
    super.initState();
    _trip = widget.trip.copy();
  }

  void _emit() {
    widget.onTripUpdated(_trip.copy());
    setState(() {});
  }

  Future<void> _openMaps() {
    return openTripInGoogleMaps(
      context,
      origin: _trip.pickupCoord,
      destination: _trip.dropCoord,
    );
  }

  Future<void> _callContact() {
    return callTripContact(context, _trip.contact.phone);
  }

  Future<void> _onStartTrip() async {
    if (_trip.isStartLocked) return;

    final picker = ImagePicker();
    final file = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 85,
      preferredCameraDevice: CameraDevice.front,
    );
    if (!mounted || file == null) return;

    final confirmed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => SelfiePreviewScreen(imageFile: File(file.path)),
      ),
    );
    if (!mounted || confirmed != true) return;

    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => const StartingTripScreen(),
        fullscreenDialog: true,
      ),
    );
    if (!mounted) return;

    _trip.status = TripUiStatus.ongoing;
    _trip.startedAtLabel = '10:34 AM'; // PHASE1-DUMMY
    _emit();
    AppSnackBar.success(context, TripsStrings.tripStarted);
  }

  Future<void> _onAddExpense() async {
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(trip: _trip),
      ),
    );
    if (!mounted || result == null) return;

    _trip.expenses = result.expenses;
    _trip.expensesTotal = result.totalAmount;
    _trip.hadNoExpenses = result.hadNoExpenses;
    if (_trip.expensesReady) {
      _trip.status = TripUiStatus.ongoingExpensesLogged;
    }
    _emit();
  }

  Future<void> _onCloseTrip() async {
    if (!_trip.canCloseTrip) return;

    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          supportPhone: TripDummyData.supportPhone, // PHASE1-DUMMY
          onVerify: (otp) async {
            // PHASE1-DUMMY
            return otp == TripDummyData.dummyOtp;
          },
        ),
      ),
    );
    if (!mounted || verified != true) return;

    _trip.status = TripUiStatus.closed;
    _emit();

    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => TripCompletedScreen(trip: _trip),
      ),
    );
    if (mounted) {
      Navigator.of(context).pop(_trip);
    }
  }

  void _showStub(String title) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(title, style: AppTextStyles.titleMedium()),
              const SizedBox(height: AppDimensions.space8),
              Text(
                'Phase 1 UI stub — full flow comes later.',
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppDimensions.space16),
              FilledButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('OK'),
              ),
              SizedBox(height: MediaQuery.paddingOf(context).bottom),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: Column(
        children: [
          Expanded(
            child: CustomScrollView(
              slivers: [
                SliverAppBar(
                  pinned: true,
                  backgroundColor: AppColors.scaffoldBackground,
                  leading: IconButton(
                    onPressed: () => Navigator.pop(context, _trip),
                    icon: const Icon(
                      Icons.arrow_back_ios_new_rounded,
                      size: AppDimensions.iconSm,
                    ),
                  ),
                  title: Text(
                    TripsStrings.tripDetailsTitle,
                    style: AppTextStyles.titleMedium(),
                  ),
                  centerTitle: true,
                  actions: [
                    IconButton(
                      onPressed: () => _showStub('Help'),
                      icon: const Icon(Icons.help_outline_rounded),
                    ),
                  ],
                ),
                SliverToBoxAdapter(
                  child: TripMapPreview(
                    pickup: _trip.pickupCoord,
                    drop: _trip.dropCoord,
                    onOpenInMaps: _openMaps,
                  ),
                ),
                SliverToBoxAdapter(
                  child: Transform.translate(
                    offset: const Offset(0, -16),
                    child: Container(
                      width: double.infinity,
                      decoration: const BoxDecoration(
                        color: AppColors.scaffoldBackground,
                        borderRadius: BorderRadius.vertical(
                          top: Radius.circular(AppDimensions.sheetTopRadius),
                        ),
                      ),
                      padding: const EdgeInsets.fromLTRB(
                        AppDimensions.screenPaddingH,
                        AppDimensions.space20,
                        AppDimensions.screenPaddingH,
                        AppDimensions.space24,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  TripsStrings.tripCodeLabel(_trip.code),
                                  style: AppTextStyles.titleLarge(),
                                ),
                              ),
                              TripStatusBadge(status: _trip.status),
                            ],
                          ),
                          const SizedBox(height: AppDimensions.space8),
                          Row(
                            children: [
                              const Icon(
                                Icons.calendar_today_outlined,
                                size: 16,
                                color: AppColors.textSecondary,
                              ),
                              const SizedBox(width: AppDimensions.space6),
                              Text(
                                _trip.scheduledLabel,
                                style: AppTextStyles.bodySmall(
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                          if (_trip.isOngoing) ...[
                            const SizedBox(height: AppDimensions.space16),
                            TripProgressStepper(trip: _trip),
                          ],
                          const SizedBox(height: AppDimensions.space16),
                          TripRouteCard(trip: _trip),
                          const SizedBox(height: AppDimensions.space16),
                          TripContactCard(
                            contact: _trip.contact,
                            onCall: _callContact,
                          ),
                          const SizedBox(height: AppDimensions.space16),
                          TripInfoSection(trip: _trip),
                          const SizedBox(height: AppDimensions.space20),
                          if (_trip.status == TripUiStatus.assigned ||
                              _trip.status ==
                                  TripUiStatus.assignedStartLocked)
                            Center(
                              child: TextButton(
                                onPressed: () =>
                                    _showStub(TripsStrings.raiseConcern),
                                child: Text.rich(
                                  TextSpan(
                                    style: AppTextStyles.bodySmall(
                                      color: AppColors.textSecondary,
                                    ),
                                    children: [
                                      const TextSpan(
                                        text: '${TripsStrings.cannotMakeTrip} ',
                                      ),
                                      TextSpan(
                                        text: TripsStrings.raiseConcern,
                                        style: AppTextStyles.bodySmall(
                                          color: AppColors.error,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            )
                          else if (_trip.isOngoing)
                            Center(
                              child: TextButton(
                                onPressed: () =>
                                    _showStub(TripsStrings.reportEmergency),
                                child: Text.rich(
                                  TextSpan(
                                    style: AppTextStyles.bodySmall(
                                      color: AppColors.error,
                                    ),
                                    children: [
                                      const TextSpan(
                                        text:
                                            '${TripsStrings.emergencyPrefix} ',
                                      ),
                                      TextSpan(
                                        text: TripsStrings.reportEmergency,
                                        style: AppTextStyles.bodySmall(
                                          color: AppColors.error,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          TripDetailsBottomBar(
            trip: _trip,
            onStartTrip: _onStartTrip,
            onAddExpense: _onAddExpense,
            onCloseTrip: _onCloseTrip,
          ),
        ],
      ),
    );
  }
}
