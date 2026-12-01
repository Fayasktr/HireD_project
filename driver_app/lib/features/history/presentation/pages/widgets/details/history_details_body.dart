import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/closure_note_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/details_skeleton.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/expenses_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/issue_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/payout_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/route_time_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/trip_header_card.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:material_ui/material_ui.dart';

/// Scrollable body of Trip history details.
///
/// While [loading], shows the header from [viewModel] (when a list summary
/// exists) above a skeleton; once loaded the skeleton cross-fades into the
/// staggered cards. The header keeps its identity across both states so it
/// never flickers.
class HistoryDetailsBody extends StatelessWidget {
  const HistoryDetailsBody({
    super.key,
    required this.viewModel,
    required this.loading,
    required this.onRefresh,
  });

  final TripDetailsViewModel? viewModel;
  final bool loading;

  /// Pull-to-refresh; ignored while [loading].
  final Future<void> Function() onRefresh;

  static const EdgeInsets _padding = EdgeInsets.fromLTRB(
    AppDimensions.screenPaddingH,
    0,
    AppDimensions.screenPaddingH,
    AppDimensions.screenPaddingBottom,
  );

  @override
  Widget build(BuildContext context) {
    final vm = viewModel;
    if (vm == null) {
      return ListView(
        padding: _padding,
        children: const [DetailsSkeleton(includeHeader: true, cardCount: 4)],
      );
    }

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: loading ? () async {} : onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: _padding,
        children: [
          FadeSlideIn(
            key: const ValueKey('details-header'),
            dy: 8,
            child: TripHeaderCard(data: vm.header),
          ),
          const SizedBox(height: AppDimensions.space12),
          AnimatedSwitcher(
            duration: AppMotion.base,
            layoutBuilder: (current, previous) => Stack(
              alignment: Alignment.topCenter,
              children: [...previous, ?current],
            ),
            child: loading
                ? const DetailsSkeleton(
                    key: ValueKey('details-skeleton'),
                    includeHeader: false,
                    cardCount: 4,
                  )
                : _Cards(key: const ValueKey('details-cards'), vm: vm),
          ),
        ],
      ),
    );
  }
}

class _Cards extends StatelessWidget {
  const _Cards({super.key, required this.vm});

  final TripDetailsViewModel vm;

  @override
  Widget build(BuildContext context) {
    // Skill order: payout → review/issue → trip details → expenses.
    final cards = <Widget>[
      if (vm.showPayout) PayoutCard(data: vm.payout),
      if (vm.showIssueCard && vm.issue != null) IssueCard(data: vm.issue!),
      if (vm.showClosureNote && vm.closureNote != null)
        ClosureNoteCard(data: vm.closureNote!),
      RouteTimeCard(data: vm.route),
      if (vm.showExpenses && vm.expenses != null)
        ExpensesCard(data: vm.expenses!),
    ];

    return Column(
      children: [
        for (var i = 0; i < cards.length; i++) ...[
          if (i > 0) const SizedBox(height: AppDimensions.space12),
          FadeSlideIn(index: i, child: cards[i]),
        ],
      ],
    );
  }
}
