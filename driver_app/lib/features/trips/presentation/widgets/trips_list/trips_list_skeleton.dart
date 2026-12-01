import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/core/widgets/skeleton/skeleton.dart';
import 'package:material_ui/material_ui.dart';

/// Shimmering placeholder shaped like the trip cards, shown on first load.
class TripsListSkeleton extends StatelessWidget {
  const TripsListSkeleton({super.key, this.cardCount = 3});

  final int cardCount;

  @override
  Widget build(BuildContext context) {
    return Skeleton(
      child: ListView.separated(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space8,
          AppDimensions.screenPaddingH,
          AppDimensions.space24,
        ),
        itemCount: cardCount,
        separatorBuilder: (_, _) =>
            const SizedBox(height: AppDimensions.space12),
        itemBuilder: (_, _) => const _TripCardSkeleton(),
      ),
    );
  }
}

class _TripCardSkeleton extends StatelessWidget {
  const _TripCardSkeleton();

  @override
  Widget build(BuildContext context) {
    return const AppSurfaceCard(
      elevated: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              SkeletonBox(width: 96, height: 14),
              Spacer(),
              SkeletonBox(width: 64, height: 22, radius: 11),
            ],
          ),
          SizedBox(height: AppDimensions.space16),
          Row(
            children: [
              SkeletonBox(height: 10, circle: true),
              SizedBox(width: AppDimensions.space12),
              Expanded(child: SkeletonBox(height: 12)),
            ],
          ),
          SizedBox(height: AppDimensions.space12),
          Row(
            children: [
              SkeletonBox(height: 10, circle: true),
              SizedBox(width: AppDimensions.space12),
              SkeletonBox(width: 180, height: 12),
            ],
          ),
          SizedBox(height: AppDimensions.space16),
          SkeletonBox(height: 40, radius: 12),
        ],
      ),
    );
  }
}
