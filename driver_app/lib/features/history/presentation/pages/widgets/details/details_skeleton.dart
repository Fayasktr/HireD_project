import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/core/widgets/skeleton/skeleton.dart';
import 'package:material_ui/material_ui.dart';

/// Shimmering placeholder cards for Trip History details loading.
class DetailsSkeleton extends StatelessWidget {
  const DetailsSkeleton({
    super.key,
    this.includeHeader = true,
    this.cardCount = 4,
  });

  final bool includeHeader;
  final int cardCount;

  @override
  Widget build(BuildContext context) {
    return Skeleton(
      child: Column(
        children: [
          if (includeHeader) ...[
            const _HeaderSkeleton(),
            const SizedBox(height: AppDimensions.space12),
          ],
          for (var i = 0; i < cardCount; i++) ...[
            if (i > 0) const SizedBox(height: AppDimensions.space12),
            _BodySkeleton(lines: i == 0 ? 4 : 2),
          ],
        ],
      ),
    );
  }
}

class _HeaderSkeleton extends StatelessWidget {
  const _HeaderSkeleton();

  @override
  Widget build(BuildContext context) {
    return const AppSurfaceCard(
      elevated: false,
      child: Row(
        children: [
          SkeletonBox(width: 44, height: 44, radius: 12),
          SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SkeletonBox(width: 110, height: 16),
                SizedBox(height: AppDimensions.space8),
                SkeletonBox(width: 180, height: 12),
              ],
            ),
          ),
          SkeletonBox(width: 72, height: 24, radius: 12),
        ],
      ),
    );
  }
}

class _BodySkeleton extends StatelessWidget {
  const _BodySkeleton({required this.lines});

  final int lines;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      elevated: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              SkeletonBox(width: 28, height: 28, radius: 8),
              SizedBox(width: AppDimensions.space8),
              SkeletonBox(width: 120, height: 14),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          for (var i = 0; i < lines; i++) ...[
            if (i > 0) const SizedBox(height: AppDimensions.space12),
            SkeletonBox(
              width: i.isOdd ? 180 : null,
              height: 12,
            ),
          ],
        ],
      ),
    );
  }
}
