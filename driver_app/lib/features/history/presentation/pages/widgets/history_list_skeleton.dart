import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/core/widgets/skeleton/skeleton.dart';
import 'package:material_ui/material_ui.dart';

/// Shimmering placeholder shaped like History cards (date header + cards).
class HistoryListSkeleton extends StatelessWidget {
  const HistoryListSkeleton({super.key, this.cardCount = 3});

  final int cardCount;

  @override
  Widget build(BuildContext context) {
    return Skeleton(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          0,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        children: [
          const SkeletonBox(width: 140, height: 14),
          const SizedBox(height: AppDimensions.space12),
          for (var i = 0; i < cardCount; i++) ...[
            if (i > 0) const SizedBox(height: AppDimensions.space12),
            const _HistoryCardSkeleton(),
          ],
        ],
      ),
    );
  }
}

class _HistoryCardSkeleton extends StatelessWidget {
  const _HistoryCardSkeleton();

  @override
  Widget build(BuildContext context) {
    return const AppSurfaceCard(
      elevated: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              SkeletonBox(width: 110, height: 16),
              Spacer(),
              SkeletonBox(width: 76, height: 24, radius: 12),
            ],
          ),
          SizedBox(height: AppDimensions.space12),
          SkeletonBox(width: 200, height: 12),
          SizedBox(height: AppDimensions.space16),
          Row(
            children: [
              SkeletonBox(height: 10, circle: true),
              SizedBox(width: AppDimensions.space12),
              Expanded(child: SkeletonBox(height: 14)),
            ],
          ),
          SizedBox(height: AppDimensions.space12),
          Row(
            children: [
              SkeletonBox(height: 10, circle: true),
              SizedBox(width: AppDimensions.space12),
              SkeletonBox(width: 170, height: 14),
            ],
          ),
          SizedBox(height: AppDimensions.space16),
          SkeletonBox(width: 150, height: 12),
        ],
      ),
    );
  }
}
