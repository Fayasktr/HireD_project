import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/di/history_injector.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:driver_app/features/history/presentation/pages/pages/trip_history_details_screen.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_filter_chips.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_screen_header.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_card.dart';
import 'package:driver_app/features/history/presentation/view_models/history_date_group.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:flutter/material.dart';

/// Trip history tab — filterable list of past trips.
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
  late final TripHistoryListController _controller;
  late final bool _ownsController;
  final ScrollController _scrollController = ScrollController();

  late _PeriodOption _period;
  late List<_PeriodOption> _periodOptions;

  @override
  void initState() {
    super.initState();
    _periodOptions = _PeriodOption.buildOptions(DateTime.now());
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
    if (mounted) setState(() {});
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
    if (!_scrollController.hasClients) return;
    if (_controller.isLoadingMore ||
        _controller.nextCursor == null ||
        _controller.loadMoreError) {
      return;
    }
    final pos = _scrollController.position;
    if (pos.pixels >= pos.maxScrollExtent - 120) {
      _controller.loadMore();
    }
  }

  void _onFilterSelected(HistoryFilter filter) {
    _controller.setFilter(filter);
  }

  Future<void> _openPeriodSheet() async {
    final selected = await showModalBottomSheet<_PeriodOption>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      barrierColor: AppColors.modalScrim,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (context) => _PeriodPickerSheet(
        options: _periodOptions,
        initial: _period,
      ),
    );
    if (selected == null || !mounted) return;
    if (selected.id == _period.id) return;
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
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: AppDimensions.screenPaddingTop),
            HistoryScreenHeader(
              periodLabel: _period.label,
              onPeriodTap: _openPeriodSheet,
            ),
            const SizedBox(height: AppDimensions.space12),
            HistoryFilterChips(
              selected: _controller.filter,
              onSelected: _onFilterSelected,
            ),
            const SizedBox(height: AppDimensions.space16),
            Expanded(child: _buildBody()),
          ],
        ),
      ),
    );
  }

  Widget _buildBody() {
    switch (_controller.phase) {
      case TripHistoryListPhase.initial:
      case TripHistoryListPhase.loading:
        return const _HistoryListSkeleton();
      case TripHistoryListPhase.error:
        return _HistoryErrorState(
          failure: _controller.lastFailure,
          onRetry: () => _controller.load(),
        );
      case TripHistoryListPhase.loaded:
        final items = _controller.items;
        if (items.isEmpty) {
          return _HistoryEmptyState(
            filter: _controller.filter,
            onClearFilters: _clearFilters,
          );
        }
        final groups = HistoryDateGroup.group(items);
        final rows = <_ListRow>[];
        for (final group in groups) {
          for (var i = 0; i < group.trips.length; i++) {
            rows.add(
              _ListRow(
                dateHeader: i == 0 ? group.label : null,
                trip: group.trips[i],
              ),
            );
          }
        }

        return RefreshIndicator(
          color: AppColors.primary,
          onRefresh: _controller.refresh,
          child: ListView.separated(
            controller: _scrollController,
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              0,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            itemCount: rows.length + 1,
            separatorBuilder: (_, index) {
              if (index >= rows.length - 1) {
                return const SizedBox.shrink();
              }
              return const SizedBox(height: AppDimensions.space12);
            },
            itemBuilder: (context, index) {
              if (index == rows.length) {
                return _LoadMoreFooter(
                  loading: _controller.isLoadingMore,
                  error: _controller.loadMoreError,
                  hasMore: _controller.nextCursor != null,
                  onRetry: _controller.loadMore,
                );
              }
              final row = rows[index];
              return TripHistoryCard(
                dateHeader: row.dateHeader,
                viewModel: HistoryTripViewModel.fromEntity(row.trip),
                onTap: () => _openDetails(row.trip),
              );
            },
          ),
        );
    }
  }
}

class _ListRow {
  const _ListRow({required this.trip, this.dateHeader});

  final String? dateHeader;
  final HistoryTrip trip;
}

class _PeriodOption {
  const _PeriodOption({
    required this.id,
    required this.label,
    this.year,
    this.month,
  });

  final String id;
  final String label;
  final int? year;
  final int? month;

  HistoryPeriod toDomain() {
    switch (id) {
      case 'this_month':
        return HistoryPeriod.thisMonth;
      case 'last_month':
        return HistoryPeriod.lastMonth;
      case 'all_time':
        return HistoryPeriod.allTime;
      default:
        return HistoryPeriod.month(year!, month!);
    }
  }

  static List<_PeriodOption> buildOptions(DateTime now) {
    final thisMonth = DateTime(now.year, now.month);
    final lastMonth = DateTime(now.year, now.month - 1);
    final twoAgo = DateTime(now.year, now.month - 2);
    final threeAgo = DateTime(now.year, now.month - 3);

    String monthYear(DateTime d) {
      const names = <String>[
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ];
      return '${names[d.month - 1]} ${d.year}';
    }

    return [
      _PeriodOption(
        id: 'this_month',
        label: HistoryStrings.periodThisMonth,
        year: thisMonth.year,
        month: thisMonth.month,
      ),
      _PeriodOption(
        id: 'last_month',
        label: 'Last month',
        year: lastMonth.year,
        month: lastMonth.month,
      ),
      _PeriodOption(
        id: 'month_${twoAgo.year}_${twoAgo.month}',
        label: monthYear(twoAgo),
        year: twoAgo.year,
        month: twoAgo.month,
      ),
      _PeriodOption(
        id: 'month_${threeAgo.year}_${threeAgo.month}',
        label: monthYear(threeAgo),
        year: threeAgo.year,
        month: threeAgo.month,
      ),
      const _PeriodOption(id: 'all_time', label: 'All time'),
    ];
  }
}

class _PeriodPickerSheet extends StatefulWidget {
  const _PeriodPickerSheet({
    required this.options,
    required this.initial,
  });

  final List<_PeriodOption> options;
  final _PeriodOption initial;

  @override
  State<_PeriodPickerSheet> createState() => _PeriodPickerSheetState();
}

class _PeriodPickerSheetState extends State<_PeriodPickerSheet> {
  late _PeriodOption _selected = widget.initial;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: AppDimensions.space12),
          Container(
            width: 40,
            height: AppDimensions.sheetGrabberHeight,
            decoration: BoxDecoration(
              color: AppColors.dragHandle,
              borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space20,
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
            ),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'Show trips from',
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
          for (var i = 0; i < widget.options.length; i++) ...[
            if (i > 0)
              const Divider(
                height: 1,
                thickness: 1,
                color: AppColors.divider,
                indent: AppDimensions.screenPaddingH,
                endIndent: AppDimensions.screenPaddingH,
              ),
            _PeriodRadioRow(
              label: widget.options[i].label,
              selected: _selected.id == widget.options[i].id,
              onTap: () => setState(() => _selected = widget.options[i]),
            ),
          ],
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space16,
              AppDimensions.screenPaddingH,
              AppDimensions.space20,
            ),
            child: SizedBox(
              width: double.infinity,
              height: AppDimensions.inputHeight,
              child: FilledButton(
                onPressed: () => Navigator.of(context).pop(_selected),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: AppColors.onPrimary,
                  shape: RoundedRectangleBorder(
                    borderRadius:
                        BorderRadius.circular(AppDimensions.radiusLg),
                  ),
                ),
                child: Text(
                  'Apply',
                  style: AppTextStyles.buttonLarge(
                    color: AppColors.onPrimary,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PeriodRadioRow extends StatelessWidget {
  const _PeriodRadioRow({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? AppColors.brandLight : AppColors.surfaceCard,
      child: InkWell(
        onTap: onTap,
        child: SizedBox(
          height: 56,
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.screenPaddingH,
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    label,
                    style: AppTextStyles.buttonLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
                Icon(
                  selected
                      ? Icons.radio_button_checked
                      : Icons.radio_button_off,
                  size: 20,
                  color: selected ? AppColors.primary : AppColors.textMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LoadMoreFooter extends StatelessWidget {
  const _LoadMoreFooter({
    required this.loading,
    required this.error,
    required this.hasMore,
    required this.onRetry,
  });

  final bool loading;
  final bool error;
  final bool hasMore;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (error) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: AppDimensions.space16),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              HistoryStrings.loadMoreError,
              style: AppTextStyles.bodySmall(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
            TextButton(
              onPressed: onRetry,
              child: Text(
                HistoryStrings.loadMoreRetry,
                style: AppTextStyles.bodySmall(
                  color: AppColors.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      );
    }
    if (loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: AppDimensions.space16),
        child: Center(
          child: SizedBox(
            width: 24,
            height: 24,
            child: CircularProgressIndicator(
              strokeWidth: 2.5,
              color: AppColors.primary,
            ),
          ),
        ),
      );
    }
    // Keep a small scroll extent so near-end load-more can fire when hasMore.
    return SizedBox(height: hasMore ? 48 : AppDimensions.space8);
  }
}

class _HistoryListSkeleton extends StatelessWidget {
  const _HistoryListSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: const [
        _SkeletonBar(width: 140, height: 14),
        SizedBox(height: AppDimensions.space8),
        _SkeletonCard(),
        SizedBox(height: AppDimensions.space12),
        _SkeletonCard(),
        SizedBox(height: AppDimensions.space12),
        _SkeletonCard(),
      ],
    );
  }
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _SkeletonBar(width: 120, height: 14),
              _SkeletonBar(width: 72, height: 22),
            ],
          ),
          SizedBox(height: AppDimensions.space12),
          _SkeletonBar(width: 200, height: 12),
          SizedBox(height: AppDimensions.space16),
          _SkeletonBar(width: double.infinity, height: 14),
          SizedBox(height: AppDimensions.space16),
          _SkeletonBar(width: 160, height: 12),
        ],
      ),
    );
  }
}

class _SkeletonBar extends StatelessWidget {
  const _SkeletonBar({required this.width, required this.height});

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: AppColors.borderDefault,
        borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
      ),
    );
  }
}

class _HistoryEmptyState extends StatelessWidget {
  const _HistoryEmptyState({
    required this.filter,
    required this.onClearFilters,
  });

  final HistoryFilter filter;
  final VoidCallback onClearFilters;

  @override
  Widget build(BuildContext context) {
    final isAll = filter == HistoryFilter.all;
    final title = switch (filter) {
      HistoryFilter.all => 'No past trips yet',
      HistoryFilter.completed => 'No completed trips in this period',
      HistoryFilter.issues => 'No issues',
    };
    final body = switch (filter) {
      HistoryFilter.all =>
        'Finished trips and any problems you reported will show up here.',
      HistoryFilter.completed =>
        'Trips you completed with the customer OTP will appear here.',
      HistoryFilter.issues =>
        'Trips where you raised a problem or HireD stepped in will appear here.',
    };

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 280),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 88,
                height: 88,
                decoration: const BoxDecoration(
                  color: AppColors.brandLight,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.route_outlined,
                  size: 40,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              Text(
                title,
                textAlign: TextAlign.center,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                body,
                textAlign: TextAlign.center,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                  height: 20 / 14,
                ),
              ),
              if (!isAll) ...[
                const SizedBox(height: AppDimensions.space16),
                TextButton(
                  onPressed: onClearFilters,
                  child: Text(
                    'Clear filters',
                    style: AppTextStyles.buttonMedium(
                      color: AppColors.primary,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _HistoryErrorState extends StatelessWidget {
  const _HistoryErrorState({
    required this.onRetry,
    this.failure,
  });

  final Failure? failure;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final isNetwork = failure is NetworkFailure;
    final isUnauthorized = failure is UnauthorizedFailure;
    final title = isNetwork
        ? HistoryStrings.errorNoInternet
        : HistoryStrings.listErrorTitle;
    final String body;
    if (isNetwork) {
      body = HistoryStrings.listErrorBody;
    } else if (isUnauthorized) {
      body = failure?.message ?? HistoryStrings.listErrorUnauthorized;
    } else if (failure?.message.isNotEmpty == true) {
      body = failure!.message;
    } else {
      body = HistoryStrings.listErrorBody;
    }
    final icon = isNetwork
        ? Icons.wifi_off_rounded
        : Icons.error_outline_rounded;

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 280),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 88,
                height: 88,
                decoration: const BoxDecoration(
                  color: AppColors.brandLight,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  icon,
                  size: 40,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              Text(
                title,
                textAlign: TextAlign.center,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                body,
                textAlign: TextAlign.center,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              SizedBox(
                height: 48,
                child: FilledButton(
                  onPressed: onRetry,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: AppColors.onPrimary,
                    minimumSize: const Size(48, 48),
                    shape: RoundedRectangleBorder(
                      borderRadius:
                          BorderRadius.circular(AppDimensions.radiusMd),
                    ),
                  ),
                  child: Text(
                    HistoryStrings.tryAgain,
                    style: AppTextStyles.buttonMedium(
                      color: AppColors.onPrimary,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
