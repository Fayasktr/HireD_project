import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/pages/trip_history_details_screen.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_filter_chips.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_screen_header.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_concern_banner.dart';
import 'package:flutter/material.dart';

/// Trip history tab — filterable list of past trips (Phase 1, local dummy data).
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

enum _ListPhase { loading, loaded, error }

/// Outcome used for local filter mapping until shared domain enums land.
enum _HistoryOutcome {
  completed,
  closedByAdmin,
  released,
  missed,
  cancelled,
}

class _HistoryScreenState extends State<HistoryScreen> {
  HistoryFilter _filter = HistoryFilter.all;
  _ListPhase _phase = _ListPhase.loaded;
  late _PeriodOption _period;
  late List<_PeriodOption> _periodOptions;

  static final List<_HistoryListItem> _allItems = _buildDummyItems();

  @override
  void initState() {
    super.initState();
    _periodOptions = _PeriodOption.buildOptions(DateTime.now());
    _period = _periodOptions.first;
  }

  List<_HistoryListItem> get _filteredItems {
    final byPeriod = _allItems.where(_period.matches).toList();
    switch (_filter) {
      case HistoryFilter.all:
        return byPeriod;
      case HistoryFilter.closed:
        // HistoryFilter.closed stands in for "Completed" until shared enums arrive.
        return byPeriod
            .where((item) => item.outcome == _HistoryOutcome.completed)
            .toList();
      case HistoryFilter.issues:
        return byPeriod.where((item) {
          if (item.hasIssue) return true;
          return item.outcome == _HistoryOutcome.closedByAdmin ||
              item.outcome == _HistoryOutcome.missed ||
              item.outcome == _HistoryOutcome.cancelled;
        }).toList();
    }
  }

  Future<void> _reload({bool showSkeleton = true}) async {
    if (showSkeleton) {
      setState(() => _phase = _ListPhase.loading);
    }
    // Phase 1: local dummy reload chrome only.
    await Future<void>.delayed(const Duration(milliseconds: 450));
    if (!mounted) return;
    setState(() => _phase = _ListPhase.loaded);
  }

  void _onFilterSelected(HistoryFilter filter) {
    if (filter == _filter) return;
    setState(() => _filter = filter);
    _reload();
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
    await _reload();
  }

  void _openDetails(_HistoryListItem item) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => TripHistoryDetailsScreen(tripId: item.tripId),
      ),
    );
  }

  void _clearFilters() {
    setState(() {
      _filter = HistoryFilter.all;
      _period = _periodOptions.first;
    });
    _reload();
  }

  @override
  Widget build(BuildContext context) {
    final items = _filteredItems;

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
              selected: _filter,
              onSelected: _onFilterSelected,
            ),
            const SizedBox(height: AppDimensions.space16),
            Expanded(child: _buildBody(items)),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(List<_HistoryListItem> items) {
    switch (_phase) {
      case _ListPhase.loading:
        return const _HistoryListSkeleton();
      case _ListPhase.error:
        return _HistoryErrorState(onRetry: () => _reload());
      case _ListPhase.loaded:
        if (items.isEmpty) {
          return _HistoryEmptyState(
            filter: _filter,
            onClearFilters: _clearFilters,
          );
        }
        return RefreshIndicator(
          color: AppColors.primary,
          onRefresh: () => _reload(showSkeleton: false),
          child: ListView.separated(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              0,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            itemCount: items.length,
            separatorBuilder: (_, _) =>
                const SizedBox(height: AppDimensions.space12),
            itemBuilder: (context, index) {
              final item = items[index];
              final showHeader = index == 0 ||
                  items[index - 1].dateHeaderKey != item.dateHeaderKey;
              return TripHistoryCard(
                dateHeader: showHeader ? item.dateHeader : null,
                tripId: item.displayTripId,
                scheduleLabel: item.scheduleLabel,
                origin: item.origin,
                destination: item.destination,
                payoutAmount: item.payoutAmount,
                statusLabel: item.statusLabel,
                concernStatus: item.concernStatus,
                concernMessage: item.concernMessage,
                onDetailsTap: () => _openDetails(item),
              );
            },
          ),
        );
    }
  }

  static List<_HistoryListItem> _buildDummyItems() {
    // Align trip codes with trip_history_details_feature_description.md § dummy matrix.
    return [
      _HistoryListItem(
        tripId: 'HD-1024',
        displayTripId: 'Trip #HD-1024',
        endedAt: DateTime(2026, 10, 3, 11, 26),
        dateHeader: 'Today · Sat, 3 Oct',
        dateHeaderKey: '2026-10-03',
        scheduleLabel: 'Sat, 3 Oct · 10:30 AM · Sharma Travels',
        origin: 'Marine Drive',
        destination: 'Infopark',
        payoutAmount: '₹855',
        outcome: _HistoryOutcome.completed,
        statusLabel: 'Completed',
      ),
      _HistoryListItem(
        tripId: 'HD-1021',
        displayTripId: 'Trip #HD-1021',
        endedAt: DateTime(2026, 10, 2, 19, 32),
        dateHeader: 'Yesterday · Fri, 2 Oct',
        dateHeaderKey: '2026-10-02',
        scheduleLabel: 'Fri, 2 Oct · 6:45 PM · Nair Logistics',
        origin: 'Vytilla',
        destination: 'Infopark',
        payoutAmount: '₹780',
        outcome: _HistoryOutcome.completed,
        statusLabel: 'Completed',
        concernStatus: TripConcernStatus.declined,
        concernMessage:
            'We could not find another driver. Please complete this trip.',
      ),
      _HistoryListItem(
        tripId: 'HD-1018',
        displayTripId: 'Trip #HD-1018',
        endedAt: DateTime(2026, 10, 1, 10, 22),
        dateHeader: 'Thu, 1 Oct',
        dateHeaderKey: '2026-10-01',
        scheduleLabel: 'Thu, 1 Oct · 9:00 AM · Sharma Travels',
        origin: 'Edappally',
        destination: 'Fort Kochi',
        payoutAmount: '₹1,020',
        outcome: _HistoryOutcome.closedByAdmin,
        statusLabel: 'Closed by HireD',
        concernStatus: TripConcernStatus.accepted,
        concernMessage: 'Checked with the customer. Closed by admin.',
      ),
      _HistoryListItem(
        tripId: 'HD-1019',
        displayTripId: 'Trip #HD-1019',
        endedAt: DateTime(2026, 9, 30, 7, 5),
        dateHeader: 'Tue, 30 Sep',
        dateHeaderKey: '2026-09-30',
        scheduleLabel: 'Wed, 30 Sep · 8:00 AM · Nair Logistics',
        origin: 'Aluva',
        destination: 'Kakkanad',
        payoutAmount: '—',
        outcome: _HistoryOutcome.released,
        statusLabel: 'Released',
        concernStatus: TripConcernStatus.accepted,
        concernMessage: 'Approved. Trip given to another driver.',
      ),
      _HistoryListItem(
        tripId: 'HD-1010',
        displayTripId: 'Trip #HD-1010',
        endedAt: DateTime(2026, 9, 28, 9, 22),
        dateHeader: 'Sun, 28 Sep',
        dateHeaderKey: '2026-09-28',
        scheduleLabel: 'Mon, 28 Sep · 8:00 AM · Sharma Travels',
        origin: 'Kakkanad',
        destination: 'Cochin International Airport',
        payoutAmount: '₹1,050',
        outcome: _HistoryOutcome.completed,
        statusLabel: 'Completed',
        concernStatus: TripConcernStatus.declined,
        concernMessage:
            'We could not find another driver in time. Please call HireD support.',
      ),
      _HistoryListItem(
        tripId: 'HD-1012',
        displayTripId: 'Trip #HD-1012',
        endedAt: DateTime(2026, 9, 24, 20, 30),
        dateHeader: 'Wed, 24 Sep',
        dateHeaderKey: '2026-09-24',
        scheduleLabel: 'Sun, 27 Sep · 9:00 AM · Nair Logistics',
        origin: 'Thevara',
        destination: 'Kalamassery',
        payoutAmount: '—',
        outcome: _HistoryOutcome.released,
        statusLabel: 'Released',
        concernStatus: TripConcernStatus.accepted,
        concernMessage: 'Approved. Reassigned.',
      ),
      _HistoryListItem(
        tripId: 'HD-1008',
        displayTripId: 'Trip #HD-1008',
        endedAt: DateTime(2026, 9, 25, 15, 35),
        dateHeader: 'Thu, 25 Sep',
        dateHeaderKey: '2026-09-25',
        scheduleLabel: 'Fri, 25 Sep · 2:00 PM · Sharma Travels',
        origin: 'Kakkanad',
        destination: 'Cochin International Airport',
        payoutAmount: '₹720',
        outcome: _HistoryOutcome.completed,
        statusLabel: 'Completed',
        concernStatus: TripConcernStatus.declined,
        concernMessage: 'Please get the OTP from the customer.',
      ),
      _HistoryListItem(
        tripId: 'HD-1006',
        displayTripId: 'Trip #HD-1006',
        endedAt: DateTime(2026, 9, 23, 15, 50),
        dateHeader: 'Tue, 23 Sep',
        dateHeaderKey: '2026-09-23',
        scheduleLabel: 'Wed, 23 Sep · 3:00 PM · Nair Logistics',
        origin: 'Aluva',
        destination: 'Cochin International Airport',
        payoutAmount: '—',
        outcome: _HistoryOutcome.closedByAdmin,
        statusLabel: 'Closed by HireD',
        concernStatus: TripConcernStatus.accepted,
        concernMessage: 'Understood. We have closed the trip. Stay safe.',
      ),
      _HistoryListItem(
        tripId: 'HD-1005',
        displayTripId: 'Trip #HD-1005',
        endedAt: DateTime(2026, 9, 22, 19, 30),
        dateHeader: 'Mon, 22 Sep',
        dateHeaderKey: '2026-09-22',
        scheduleLabel: 'Tue, 22 Sep · 9:00 AM · Nair Logistics',
        origin: 'Kaloor',
        destination: 'Aluva',
        payoutAmount: '—',
        outcome: _HistoryOutcome.closedByAdmin,
        statusLabel: 'Closed by HireD',
      ),
      _HistoryListItem(
        tripId: 'HD-1003',
        displayTripId: 'Trip #HD-1003',
        endedAt: DateTime(2026, 9, 19, 12, 0),
        dateHeader: 'Fri, 19 Sep',
        dateHeaderKey: '2026-09-19',
        scheduleLabel: 'Sat, 19 Sep · 11:00 AM · Sharma Travels',
        origin: 'Palarivattom',
        destination: 'Marine Drive',
        payoutAmount: '—',
        outcome: _HistoryOutcome.released,
        statusLabel: 'Released',
      ),
      _HistoryListItem(
        tripId: 'HD-1002',
        displayTripId: 'Trip #HD-1002',
        endedAt: DateTime(2026, 9, 18, 8, 0),
        dateHeader: 'Thu, 18 Sep',
        dateHeaderKey: '2026-09-18',
        scheduleLabel: 'Fri, 18 Sep · 7:00 AM · Sharma Travels',
        origin: 'Kakkanad',
        destination: 'Cochin International Airport',
        payoutAmount: '—',
        outcome: _HistoryOutcome.missed,
        statusLabel: 'Missed',
      ),
      _HistoryListItem(
        tripId: 'HD-1001',
        displayTripId: 'Trip #HD-1001',
        endedAt: DateTime(2026, 9, 17, 17, 0),
        dateHeader: 'Wed, 17 Sep',
        dateHeaderKey: '2026-09-17',
        scheduleLabel: 'Thu, 17 Sep · 5:00 PM · Nair Logistics',
        origin: 'Vytilla',
        destination: 'Infopark',
        payoutAmount: '—',
        outcome: _HistoryOutcome.cancelled,
        statusLabel: 'Cancelled',
      ),
    ]..sort((a, b) => b.endedAt.compareTo(a.endedAt));
  }
}

class _HistoryListItem {
  const _HistoryListItem({
    required this.tripId,
    required this.displayTripId,
    required this.endedAt,
    required this.dateHeader,
    required this.dateHeaderKey,
    required this.scheduleLabel,
    required this.origin,
    required this.destination,
    required this.payoutAmount,
    required this.outcome,
    required this.statusLabel,
    this.concernStatus,
    this.concernMessage,
  });

  /// Opaque id / trip code passed to details (e.g. HD-1024).
  final String tripId;
  final String displayTripId;
  final DateTime endedAt;
  final String dateHeader;
  final String dateHeaderKey;
  final String scheduleLabel;
  final String origin;
  final String destination;
  final String payoutAmount;
  final _HistoryOutcome outcome;
  final String statusLabel;
  final TripConcernStatus? concernStatus;
  final String? concernMessage;

  bool get hasIssue =>
      concernStatus != null &&
      concernMessage != null &&
      concernMessage!.trim().isNotEmpty;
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

  bool get isAllTime => year == null;

  bool matches(_HistoryListItem item) {
    if (isAllTime) return true;
    return item.endedAt.year == year && item.endedAt.month == month;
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

/// Period picker bottom sheet (private to this screen file).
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
      HistoryFilter.closed => 'No completed trips in this period',
      HistoryFilter.issues => 'No issues',
    };
    final body = switch (filter) {
      HistoryFilter.all =>
        'Finished trips and any problems you reported will show up here.',
      HistoryFilter.closed =>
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
  const _HistoryErrorState({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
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
                  Icons.wifi_off_rounded,
                  size: 40,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              Text(
                'Something went wrong',
                textAlign: TextAlign.center,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              Text(
                'Check your connection and try again.',
                textAlign: TextAlign.center,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              SizedBox(
                height: AppDimensions.backButtonSize,
                child: FilledButton(
                  onPressed: onRetry,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: AppColors.onPrimary,
                    shape: RoundedRectangleBorder(
                      borderRadius:
                          BorderRadius.circular(AppDimensions.radiusMd),
                    ),
                  ),
                  child: Text(
                    'Try again',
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
