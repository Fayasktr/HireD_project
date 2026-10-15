import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/di/history_injector.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/closure_note_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/details_skeleton.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/expenses_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/issue_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/payout_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/route_time_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/trip_header_card.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/material.dart';

/// Read-only Trip History details — one screen, conditional cards.
class TripHistoryDetailsScreen extends StatefulWidget {
  const TripHistoryDetailsScreen({
    super.key,
    required this.tripId,
    this.listSummary,
    this.getTripHistoryDetails,
  });

  final String tripId;

  /// Optional list-row summary for immediate header while details load.
  final HistoryTrip? listSummary;

  /// Injectable for tests; defaults to [HistoryInjector].
  final GetTripHistoryDetails? getTripHistoryDetails;

  @override
  State<TripHistoryDetailsScreen> createState() =>
      _TripHistoryDetailsScreenState();
}

enum _DetailsLoadState { loading, loaded, error, notFound, noInternet }

class _TripHistoryDetailsScreenState extends State<TripHistoryDetailsScreen> {
  late final GetTripHistoryDetails _getDetails;
  _DetailsLoadState _state = _DetailsLoadState.loading;
  TripDetailsViewModel? _viewModel;
  String? _requestId;
  Failure? _failure;

  @override
  void initState() {
    super.initState();
    // PHASE1-DUMMY: defaults to FakeTripHistoryRepository via HistoryInjector.
    _getDetails =
        widget.getTripHistoryDetails ?? HistoryInjector.createGetTripHistoryDetails();
    if (widget.listSummary != null) {
      _viewModel = TripDetailsViewModel.fromListSummary(widget.listSummary!);
    }
    _load();
  }

  @override
  void didUpdateWidget(covariant TripHistoryDetailsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.tripId != widget.tripId) {
      _viewModel = widget.listSummary == null
          ? null
          : TripDetailsViewModel.fromListSummary(widget.listSummary!);
      _load();
    }
  }

  Future<void> _load() async {
    final tripId = widget.tripId;
    _requestId = tripId;
    setState(() {
      _state = _DetailsLoadState.loading;
      _failure = null;
    });

    final result = await _getDetails(tripId);
    if (!mounted || _requestId != tripId) return;

    result.fold(
      (failure) {
        setState(() {
          _failure = failure;
          if (failure is NotFoundFailure) {
            _state = _DetailsLoadState.notFound;
          } else if (failure is NetworkFailure) {
            _state = _DetailsLoadState.noInternet;
          } else {
            _state = _DetailsLoadState.error;
          }
        });
      },
      (details) {
        setState(() {
          _viewModel = TripDetailsViewModel.fromDetails(details);
          _state = _DetailsLoadState.loaded;
        });
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        backgroundColor: AppColors.scaffoldBackground,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leading: IconButton(
          onPressed: () => Navigator.of(context).maybePop(),
          icon: const Icon(
            Icons.chevron_left,
            size: AppDimensions.iconMd,
            color: AppColors.textPrimary,
          ),
          constraints: const BoxConstraints(
            minWidth: 40,
            minHeight: 40,
          ),
        ),
        title: Text(
          HistoryStrings.detailsTitle,
          style: AppTextStyles.titleMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ).copyWith(fontSize: 18),
        ),
      ),
      body: SafeArea(
        top: false,
        child: _buildBody(),
      ),
    );
  }

  Widget _buildBody() {
    switch (_state) {
      case _DetailsLoadState.loading:
        return _buildLoading();
      case _DetailsLoadState.loaded:
        return _buildLoaded(_viewModel!);
      case _DetailsLoadState.notFound:
        return _ErrorState(
          title: HistoryStrings.notFoundTitle,
          body: HistoryStrings.notFoundBody,
          actionLabel: HistoryStrings.backToHistory,
          onAction: () => Navigator.of(context).maybePop(),
        );
      case _DetailsLoadState.noInternet:
        return _ErrorState(
          title: HistoryStrings.errorTitle,
          body: HistoryStrings.errorNoInternet,
          actionLabel: HistoryStrings.tryAgain,
          onAction: _load,
        );
      case _DetailsLoadState.error:
        return _ErrorState(
          title: HistoryStrings.errorTitle,
          body: _failure?.message ?? HistoryStrings.errorBody,
          actionLabel: HistoryStrings.tryAgain,
          onAction: _load,
        );
    }
  }

  Widget _buildLoading() {
    final hasHeader = _viewModel != null;
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        if (hasHeader) ...[
          TripHeaderCard(data: _viewModel!.header),
          const SizedBox(height: AppDimensions.space12),
          const DetailsSkeleton(includeHeader: false, cardCount: 4),
        ] else
          const DetailsSkeleton(includeHeader: true, cardCount: 4),
      ],
    );
  }

  Widget _buildLoaded(TripDetailsViewModel vm) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        TripHeaderCard(data: vm.header),
        if (vm.showIssueCard && vm.issue != null) ...[
          const SizedBox(height: AppDimensions.space12),
          IssueCard(data: vm.issue!),
        ],
        if (vm.showClosureNote && vm.closureNote != null) ...[
          const SizedBox(height: AppDimensions.space12),
          ClosureNoteCard(data: vm.closureNote!),
        ],
        const SizedBox(height: AppDimensions.space12),
        RouteTimeCard(data: vm.route),
        if (vm.showExpenses && vm.expenses != null) ...[
          const SizedBox(height: AppDimensions.space12),
          ExpensesCard(data: vm.expenses!),
        ],
        if (vm.showPayout) ...[
          const SizedBox(height: AppDimensions.space12),
          PayoutCard(data: vm.payout),
        ],
      ],
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({
    required this.title,
    required this.body,
    required this.actionLabel,
    required this.onAction,
  });

  final String title;
  final String body;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.route_outlined,
              size: 64,
              color: AppColors.primary.withValues(alpha: 0.35),
            ),
            const SizedBox(height: AppDimensions.space16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: AppTextStyles.titleMedium(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w600,
              ).copyWith(fontSize: 18),
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              body,
              textAlign: TextAlign.center,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppDimensions.space20),
            SizedBox(
              height: 44,
              child: FilledButton(
                onPressed: onAction,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: AppColors.onPrimary,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                ),
                child: Text(actionLabel),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
