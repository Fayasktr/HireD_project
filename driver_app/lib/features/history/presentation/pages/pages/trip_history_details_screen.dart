import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/di/history_injector.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_details_controller.dart';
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
    this.controller,
    this.getTripHistoryDetails,
  });

  final String tripId;

  /// Optional list-row summary for immediate header while details load.
  final HistoryTrip? listSummary;

  /// Injectable controller for tests.
  final TripHistoryDetailsController? controller;

  /// Used when [controller] is null.
  final GetTripHistoryDetails? getTripHistoryDetails;

  @override
  State<TripHistoryDetailsScreen> createState() =>
      _TripHistoryDetailsScreenState();
}

class _TripHistoryDetailsScreenState extends State<TripHistoryDetailsScreen> {
  late final TripHistoryDetailsController _controller;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    if (widget.controller != null) {
      _controller = widget.controller!;
      _ownsController = false;
    } else {
      _controller = TripHistoryDetailsController(
        getTripHistoryDetails: widget.getTripHistoryDetails ??
            HistoryInjector.createGetTripHistoryDetails(),
      );
      _ownsController = true;
    }
    _controller.addListener(_onControllerChanged);
    _controller.load(
      tripId: widget.tripId,
      listSummary: widget.listSummary,
    );
  }

  void _onControllerChanged() {
    if (mounted) setState(() {});
  }

  @override
  void didUpdateWidget(covariant TripHistoryDetailsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.tripId != widget.tripId) {
      _controller.load(
        tripId: widget.tripId,
        listSummary: widget.listSummary,
      );
    }
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerChanged);
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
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
    switch (_controller.phase) {
      case TripHistoryDetailsPhase.loading:
        return _buildLoading();
      case TripHistoryDetailsPhase.loaded:
        final vm = _controller.viewModel;
        if (vm == null) return _buildLoading();
        return _buildLoaded(vm);
      case TripHistoryDetailsPhase.notFound:
        return _ErrorState(
          title: HistoryStrings.notFoundTitle,
          body: HistoryStrings.notFoundBody,
          actionLabel: HistoryStrings.backToHistory,
          onAction: () => Navigator.of(context).maybePop(),
        );
      case TripHistoryDetailsPhase.noInternet:
        return _ErrorState(
          title: HistoryStrings.errorTitle,
          body: HistoryStrings.errorNoInternet,
          actionLabel: HistoryStrings.tryAgain,
          onAction: _controller.retry,
        );
      case TripHistoryDetailsPhase.error:
        return _ErrorState(
          title: HistoryStrings.errorTitle,
          body: HistoryStrings.errorBody,
          actionLabel: HistoryStrings.tryAgain,
          onAction: _controller.retry,
        );
    }
  }

  Widget _buildLoading() {
    final vm = _controller.viewModel;
    final hasHeader = vm != null;
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        if (hasHeader) ...[
          TripHeaderCard(data: vm.header),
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
