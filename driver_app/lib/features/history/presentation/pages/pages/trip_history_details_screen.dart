import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/widgets/app_circle_button.dart';
import 'package:driver_app/core/widgets/app_state_switcher.dart';
import 'package:driver_app/features/history/di/history_injector.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_details_controller.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/history_details_body.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_error_view.dart';
import 'package:driver_app/features/history/presentation/view_models/history_error_presentation.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Read-only Trip History details — one screen, conditional cards.
///
/// Wires [TripHistoryDetailsController] to widgets: [HistoryDetailsBody] for
/// loading/loaded and [HistoryErrorView] for every failure phase.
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
    // Body rebuilds via ListenableBuilder.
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

  /// Pull-to-refresh: keeps the content on screen and tells the driver if
  /// the refresh could not complete.
  Future<void> _onRefresh() async {
    final failure = await _controller.refresh();
    if (!mounted || failure == null) return;
    if (_controller.phase == TripHistoryDetailsPhase.loaded) {
      AppSnackBar.error(context, HistoryStrings.detailsRefreshFailed);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leadingWidth: 64,
        leading: Center(
          child: AppCircleButton(
            icon: Icons.chevron_left_rounded,
            tooltip: HistoryStrings.back,
            size: 40,
            onPressed: () => Navigator.of(context).maybePop(),
          ),
        ),
        title: Text(
          HistoryStrings.detailsTitle,
          style: AppTextStyles.titleSmall(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListenableBuilder(
          listenable: _controller,
          builder: (context, _) {
            return AppStateSwitcher(
              stateKey: _bodyKey(),
              child: _buildBody(),
            );
          },
        ),
      ),
    );
  }

  String _bodyKey() {
    switch (_controller.phase) {
      case TripHistoryDetailsPhase.loading:
      case TripHistoryDetailsPhase.loaded:
        // Loading (with a summary) and loaded share one body so the header
        // stays put while the skeleton cross-fades into the cards.
        return _controller.viewModel == null ? 'loading' : 'content';
      case TripHistoryDetailsPhase.notFound:
        return 'notFound';
      case TripHistoryDetailsPhase.noInternet:
        return 'noInternet';
      case TripHistoryDetailsPhase.error:
        return 'error';
    }
  }

  Widget _buildBody() {
    switch (_controller.phase) {
      case TripHistoryDetailsPhase.loading:
        return HistoryDetailsBody(
          viewModel: _controller.viewModel,
          loading: true,
          onRefresh: _onRefresh,
        );
      case TripHistoryDetailsPhase.loaded:
        return HistoryDetailsBody(
          viewModel: _controller.viewModel,
          loading: _controller.viewModel == null,
          onRefresh: _onRefresh,
        );
      case TripHistoryDetailsPhase.notFound:
        return _errorView(const NotFoundFailure());
      case TripHistoryDetailsPhase.noInternet:
        return _errorView(const NetworkFailure());
      case TripHistoryDetailsPhase.error:
        return _errorView(_controller.lastFailure);
    }
  }

  Widget _errorView(Failure? failure) {
    return HistoryErrorView(
      presentation: HistoryErrorPresentation.forDetails(failure),
      onRetry: _controller.retry,
      onBack: () => Navigator.of(context).maybePop(),
    );
  }
}
