import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_load_more_footer.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_card.dart';
import 'package:driver_app/features/history/presentation/view_models/history_list_row.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:material_ui/material_ui.dart';

/// Pull-to-refresh, paginated list of History cards.
///
/// Presentation only: the parent owns the scroll controller (so it can fire
/// pagination) and decides what happens on tap / refresh / retry.
class HistoryTripList extends StatelessWidget {
  const HistoryTripList({
    super.key,
    required this.rows,
    required this.scrollController,
    required this.onRefresh,
    required this.onTripTap,
    required this.isLoadingMore,
    required this.loadMoreError,
    required this.hasMore,
    required this.onLoadMoreRetry,
  });

  /// Only the first screenful staggers in; later pages just appear, so
  /// scrolling back never replays entrance animations.
  static const int _animatedRows = 8;

  final List<HistoryListRow> rows;
  final ScrollController scrollController;
  final Future<void> Function() onRefresh;
  final ValueChanged<HistoryTrip> onTripTap;
  final bool isLoadingMore;
  final bool loadMoreError;
  final bool hasMore;
  final VoidCallback onLoadMoreRetry;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: onRefresh,
      child: ListView.separated(
        controller: scrollController,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          0,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        itemCount: rows.length + 1,
        separatorBuilder: (_, index) {
          if (index >= rows.length - 1) return const SizedBox.shrink();
          return const SizedBox(height: AppDimensions.space12);
        },
        itemBuilder: (context, index) {
          if (index == rows.length) {
            return HistoryLoadMoreFooter(
              loading: isLoadingMore,
              error: loadMoreError,
              hasMore: hasMore,
              onRetry: onLoadMoreRetry,
            );
          }
          final row = rows[index];
          final card = RepaintBoundary(
            child: TripHistoryCard(
              key: ValueKey('history-${row.trip.id}'),
              dateHeader: row.dateHeader,
              viewModel: HistoryTripViewModel.fromEntity(row.trip),
              onTap: () {
                AppMotion.tap();
                onTripTap(row.trip);
              },
            ),
          );
          if (index >= _animatedRows) return card;
          return FadeSlideIn(
            key: ValueKey('history-in-${row.trip.id}'),
            index: index,
            child: card,
          );
        },
      ),
    );
  }
}
