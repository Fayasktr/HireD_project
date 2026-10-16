import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/di/concern_injector.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_by_id.dart';
import 'package:driver_app/features/concern/presentation/widgets/emergency_concern_sheet.dart';
import 'package:driver_app/features/concern/presentation/widgets/pre_trip_concern_sheet.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/selfie/selfie_preview_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_modals/starting_trip_screen.dart';
import 'package:driver_app/features/trips/presentation/trip_launchers.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_concern_card.dart';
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
    this.actionsController,
    this.getConcernById,
  });

  final Trip trip;
  final ValueChanged<Trip> onTripUpdated;
  final TripActionsController? actionsController;
  final GetConcernByIdUseCase? getConcernById;

  @override
  State<TripDetailsScreen> createState() => _TripDetailsScreenState();
}

class _TripDetailsScreenState extends State<TripDetailsScreen> {
  late Trip _trip;
  late final TripActionsController _actions;
  late final GetConcernByIdUseCase _getConcernById;
  static const _timeFormatter = TripTimeFormatter();

  Concern? _concernDetail;
  bool _loadingConcern = false;

  @override
  void initState() {
    super.initState();
    _trip = widget.trip;
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _getConcernById =
        widget.getConcernById ?? ConcernInjector.getConcernByIdUseCase();
    _loadConcernDetail();
  }

  Future<void> _loadConcernDetail() async {
    final concernId = _trip.latestConcern?.id.trim() ?? '';
    if (concernId.isEmpty) return;

    setState(() => _loadingConcern = true);
    final result = await _getConcernById(concernId);
    if (!mounted) return;

    result.fold(
      (_) {
        setState(() => _loadingConcern = false);
      },
      (concern) {
        final snapshot = TripLatestConcern.fromConcern(concern);
        setState(() {
          _concernDetail = concern;
          _loadingConcern = false;
          _trip = _trip.copyWith(latestConcern: snapshot);
        });
        widget.onTripUpdated(_trip);
      },
    );
  }

  TripExpenseDraft get _draft => _actions.expenseDraftFor(_trip.id);

  String? get _startedAtLabel {
    final startedAt = _trip.startedAt;
    if (startedAt == null) return null;
    return _timeFormatter.formatForDisplay(
      startedAt,
      deviceTimeZoneOffset: DateTime.now().timeZoneOffset,
    );
  }

  void _emit(Trip updated) {
    _trip = updated;
    widget.onTripUpdated(updated);
    setState(() {});
  }

  Future<void> _openMaps() {
    return openTripInGoogleMaps(
      context,
      origin: _trip.pickup,
      destination: _trip.destination,
    );
  }

  Future<void> _callContact() {
    return callTripContact(context, _trip.contactPhone);
  }

  Future<void> _onStartTrip() async {
    if (_trip.startLocked || _trip.concernApproved || _trip.concernPending) {
      return;
    }

    final picker = ImagePicker();
    final file = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 85,
      preferredCameraDevice: CameraDevice.front,
    );
    if (!mounted || file == null) return;

    final confirmed = await SelfiePreviewScreen.show(
      context,
      imageFile: File(file.path),
    );
    if (!mounted || confirmed != true) return;

    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => const StartingTripScreen(),
        fullscreenDialog: true,
      ),
    );
    if (!mounted) return;

    final started = await _actions.startTrip(
      trip: _trip,
      selfiePath: file.path,
      timestamp: DateTime.now().toUtc(),
    );
    if (!mounted) return;

    started.fold((failure) => AppSnackBar.error(context, failure.message), (
      trip,
    ) {
      _emit(trip);
      AppSnackBar.success(context, TripsStrings.tripStarted);
    });
  }

  Future<void> _onAddExpense() async {
    if (_trip.concernApproved) return;
    final draft = _draft;
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(
          trip: _trip,
          initialExpenses: draft.expenses,
          initialHadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    if (!mounted || result == null) return;

    final outcome = await _actions.persistExpenses(
      trip: _trip,
      expenses: result.expenses,
      hadNoExpenses: result.hadNoExpenses,
    );
    if (!mounted) return;
    final failed = outcome.fold((f) => f.message, (_) => null);
    if (failed != null) {
      AppSnackBar.error(context, failed);
      return;
    }

    setState(() {});
  }

  Future<void> _onCloseTrip() async {
    if (!_actions.canCloseTrip(_trip)) return;

    final draft = _draft;
    double? creditedAmount;
    double? newWalletBalance;
    String? durationLabel;
    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          supportPhone: _trip.contactPhone,
          onVerify: (otp) async {
            final outcome = await _actions.verifyCloseOtp(
              trip: _trip,
              otp: otp,
              timestamp: DateTime.now().toUtc(),
            );
            return outcome.fold((_) => false, (close) {
              creditedAmount = close.walletCreditAmount;
              newWalletBalance = close.newWalletBalance;
              durationLabel = close.durationLabel;
              return true;
            });
          },
        ),
      ),
    );
    if (!mounted || verified != true || creditedAmount == null) return;

    final closed = _trip.copyWith(
      status: TripStatus.closed,
      walletCreditAmount: creditedAmount,
      completedAt: DateTime.now().toUtc(),
    );
    _emit(closed);

    await Navigator.of(context).push<Object?>(
      MaterialPageRoute<Object?>(
        builder: (_) => TripCompletedScreen(
          trip: closed,
          walletCreditAmount: creditedAmount!,
          newWalletBalance: newWalletBalance,
          durationLabel: durationLabel,
          expensesTotal: draft.totalAmount,
          expenses: draft.expenses,
          hadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    // Always leave details after a successful close (whether user tapped
    // "Back to trips" or only popped the completion screen).
    if (mounted) {
      Navigator.of(context).pop(closed);
    }
  }

  Future<void> _onRaiseConcern() async {
    final submitted = await PreTripConcernSheet.show(context, trip: _trip);
    if (!submitted || !mounted) return;
    setState(() {
      _trip = _trip.copyWith(
        latestConcern: TripLatestConcern.pendingReview(),
        startLocked: true,
      );
      _concernDetail = null;
    });
    widget.onTripUpdated(_trip);
    await _loadConcernDetail();
  }

  Future<void> _onReportEmergency() async {
    final submitted = await EmergencyConcernSheet.show(context, trip: _trip);
    if (!submitted || !mounted) return;
    setState(() {
      _trip = _trip.copyWith(
        latestConcern: TripLatestConcern.pendingReview(
          type: ConcernType.emergency,
        ),
      );
      _concernDetail = null;
    });
    widget.onTripUpdated(_trip);
    await _loadConcernDetail();
  }

  /// Raise / emergency entry points — hidden while a concern is pending or approved.
  List<Widget> _buildConcernActions() {
    if (_trip.concernPending || _trip.concernApproved) {
      return const [];
    }

    if (_trip.isAssigned) {
      return [
        Center(
          child: TextButton(
            onPressed: _onRaiseConcern,
            child: Text.rich(
              TextSpan(
                style: AppTextStyles.bodySmall(
                  color: AppColors.textSecondary,
                ),
                children: [
                  const TextSpan(text: '${TripsStrings.cannotMakeTrip} '),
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
        ),
      ];
    }

    if (_trip.isOngoing) {
      return [
        Center(
          child: TextButton(
            onPressed: _onReportEmergency,
            child: Text.rich(
              TextSpan(
                style: AppTextStyles.bodySmall(color: AppColors.error),
                children: [
                  const TextSpan(text: '${TripsStrings.emergencyPrefix} '),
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
      ];
    }

    return const [];
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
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
                      onPressed: () =>
                          callTripContact(context, _trip.contactPhone),
                      icon: const Icon(Icons.help_outline_rounded),
                    ),
                  ],
                ),
                SliverToBoxAdapter(
                  child: TripMapPreview(
                    pickup: _trip.pickup,
                    drop: _trip.destination,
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
                            TripProgressStepper(
                              trip: _trip,
                              expensesReady: draft.isReady,
                              expensesTotal: draft.totalAmount,
                              startedAtLabel: _startedAtLabel,
                            ),
                          ],
                          const SizedBox(height: AppDimensions.space16),
                          TripRouteCard(trip: _trip),
                          const SizedBox(height: AppDimensions.space16),
                          TripContactCard(
                            name: _trip.contactName,
                            companyLabel: _trip.contactCompanyLabel,
                            initials: _trip.contactInitials,
                            onCall: _callContact,
                          ),
                          const SizedBox(height: AppDimensions.space16),
                          TripInfoSection(trip: _trip),
                          if (_trip.latestConcern != null) ...[
                            const SizedBox(height: AppDimensions.space16),
                            TripConcernCard.fromLatest(
                              latest: _trip.latestConcern!,
                              detail: _concernDetail,
                              isLoading: _loadingConcern,
                            ),
                          ],
                          const SizedBox(height: AppDimensions.space20),
                          ..._buildConcernActions(),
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
            canCloseTrip: _actions.canCloseTrip(_trip),
            expensesReady: draft.isReady,
            expensesTotal: draft.totalAmount,
            onStartTrip: _onStartTrip,
            onAddExpense: _onAddExpense,
            onCloseTrip: _onCloseTrip,
          ),
        ],
      ),
    );
  }
}
