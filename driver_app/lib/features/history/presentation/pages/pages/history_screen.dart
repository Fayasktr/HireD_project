import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/core/widgets/app_state_switcher.dart';
import 'package:driver_app/features/history/di/history_injector.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:driver_app/features/history/presentation/pages/pages/trip_history_details_screen.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_empty_state.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_error_view.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_filter_chips.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_list_skeleton.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_period_sheet.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_screen_header.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_trip_list.dart';
import 'package:driver_app/features/history/presentation/view_models/history_empty_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/history_error_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/history_list_row.dart';
import 'package:driver_app/features/history/presentation/view_models/history_period_option.dart';
import 'package:material_ui/material_ui.dart';

/// Trip history tab — filterable, paginated list of past trips.
///
/// Wires [TripHistoryListController] to widgets; each state (loading, error,
/// empty, loaded) is its own widget and the period options live in
/// [HistoryPeriodOption].
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({
    super.key,
    this.controller,
    this.getTripHistory,
  });

  /// Injectable controller for tests; defaults to injector-backed instance.
  final TripHistoryListController? controller;

  /// Used when [controller] is null.
  final GetTripHistory? getTripHistory;

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  /// Distance from the end of the list at which the next page is requested.
  static const double _loadMoreThreshold = 120;

  late final TripHistoryListController _controller;
  late final bool _ownsController;
  final ScrollController _scrollController = ScrollController();

  late final List<HistoryPeriodOption> _periodOptions;
  late HistoryPeriodOption _period;
  bool _periodSheetOpen = false;

  @override
  void initState() {
    super.initState();
    _periodOptions = HistoryPeriodOption.buildOptions(DateTime.now());
    _period = _periodOptions.first;
    if (widget.controller != null) {
      _controller = widget.controller!;
      _ownsController = false;
    } else {
      final getHistory =
          widget.getTripHistory ?? HistoryInjector.createGetTripHistory();
      _controller = TripHistoryListController(
        getTripHistory: getHistory,
        observeTripHistoryChanges:
            ObserveTripHistoryChanges(HistoryInjector.createRepository()),
      );
      _ownsController = true;
    }
    _controller.addListener(_onControllerChanged);
    _scrollController.addListener(_onScroll);
    _controller
      ..startListening()
      ..load();
  }

  void _onControllerChanged() {
    // List body rebuilds via ListenableBuilder.
  }

  @override
  void dispose() {
    _scrollController
      ..removeListener(_onScroll)
      ..dispose();
    _controller
      ..removeListener(_onControllerChanged)
      ..stopListening();
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  void _onScroll() {
    // During a state cross-fade two lists can briefly share the controller.
    if (_scrollController.positions.length != 1) return;
    if (_controller.isLoadingMore ||
        _controller.nextCursor == null ||
        _controller.loadMoreError) {
      return;
    }
    final pos = _scrollController.position;
    if (pos.pixels >= pos.maxScrollExtent - _loadMoreThreshold) {
      _controller.loadMore();
    }
  }

  void _onFilterSelected(HistoryFilter filter) {
    _controller.setFilter(filter);
  }

  Future<void> _openPeriodSheet() async {
    setState(() => _periodSheetOpen = true);
    final selected = await HistoryPeriodSheet.show(
      context,
      options: _periodOptions,
      initial: _period,
    );
    if (!mounted) return;
    setState(() => _periodSheetOpen = false);
    if (selected == null || selected.id == _period.id) return;
    setState(() => _period = selected);
    await _controller.setPeriod(selected.toDomain());
  }

  void _openDetails(HistoryTrip trip) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => TripHistoryDetailsScreen(
          tripId: trip.id,
          listSummary: trip,
        ),
      ),
    );
  }

  Future<void> _clearFilters() async {
    setState(() => _period = _periodOptions.first);
    await _controller.setFilter(HistoryFilter.all);
    await _controller.setPeriod(_period.toDomain());
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: AppDimensions.screenPaddingTop),
            HistoryScreenHeader(
              periodLabel: _period.label,
              periodExpanded: _periodSheetOpen,
              onPeriodTap: _openPeriodSheet,
            ),
            const SizedBox(height: AppDimensions.space12),
            ListenableBuilder(
              listenable: _controller,
              builder: (context, _) {
                final showStaleBanner = _controller.refreshFailed &&
                    _controller.phase == TripHistoryListPhase.loaded;
                return Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      HistoryFilterChips(
                        selected: _controller.filter,
                        onSelected: _onFilterSelected,
                      ),
                      const SizedBox(height: AppDimensions.space12),
                      AppInlineBanner(
                        visible: showStaleBanner,
                        message: HistoryStrings.listRefreshFailed,
                        actionLabel: HistoryStrings.refreshRetry,
                        onAction: _controller.refresh,
                      ),
                      Expanded(
                        child: AppStateSwitcher(
                          stateKey: _bodyKey(),
                          child: _buildBody(),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  String _bodyKey() {
    switch (_controller.phase) {
      case TripHistoryListPhase.initial:
      case TripHistoryListPhase.loading:
        return 'loading';
      case TripHistoryListPhase.error:
        return 'error';
      case TripHistoryListPhase.loaded:
        return _controller.items.isEmpty ? 'empty' : 'content';
    }
  }

  Widget _buildBody() {
    switch (_controller.phase) {
      case TripHistoryListPhase.initial:
      case TripHistoryListPhase.loading:
        return const HistoryListSkeleton();
      case TripHistoryListPhase.error:
        return AppRefreshView(
          onRefresh: _controller.refresh,
          fillViewport: true,
          child: HistoryErrorView(
            presentation:
                HistoryErrorPresentation.forList(_controller.lastFailure),
            onRetry: _controller.load,
          ),
        );
      case TripHistoryListPhase.loaded:
        final items = _controller.items;
        if (items.isEmpty) {
          return AppRefreshView(
            onRefresh: _controller.refresh,
            fillViewport: true,
            child: HistoryEmptyState(
              presentation: HistoryEmptyPresentation.from(
                filter: _controller.filter,
                isDefaultPeriod: _period.id == _periodOptions.first.id,
                periodLabel: _period.label,
              ),
              onClearFilters: _clearFilters,
            ),
          );
        }
        return HistoryTripList(
          rows: HistoryListRow.fromTrips(items),
          scrollController: _scrollController,
          onRefresh: _controller.refresh,
          onTripTap: _openDetails,
          isLoadingMore: _controller.isLoadingMore,
          loadMoreError: _controller.loadMoreError,
          hasMore: _controller.nextCursor != null,
          onLoadMoreRetry: _controller.loadMore,
        );
    }
  }
}
