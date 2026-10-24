import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';

/// Shimmer-ish skeleton cards for Trip History details loading.
class DetailsSkeleton extends StatefulWidget {
  const DetailsSkeleton({
    super.key,
    this.includeHeader = true,
    this.cardCount = 4,
  });

  final bool includeHeader;
  final int cardCount;

  @override
  State<DetailsSkeleton> createState() => _DetailsSkeletonState();
}

class _DetailsSkeletonState extends State<DetailsSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        final t = 0.55 + (_controller.value * 0.35);
        return Opacity(opacity: t, child: child);
      },
      child: Column(
        children: [
          if (widget.includeHeader) ...[
            const _SkeletonCard(height: 88),
            const SizedBox(height: AppDimensions.space12),
          ],
          for (var i = 0; i < widget.cardCount; i++) ...[
            if (i > 0) const SizedBox(height: AppDimensions.space12),
            _SkeletonCard(height: i == 0 ? 160 : 120),
          ],
        ],
      ),
    );
  }
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard({required this.height});

  final double height;

  @override
  Widget build(BuildContext context) {
    // Use minHeight so bar + padding content cannot overflow a tight fixed height
    // (e.g. header at 88 with 16px padding needs ~90).
    return Container(
      width: double.infinity,
      constraints: BoxConstraints(minHeight: height),
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 140,
            height: 14,
            decoration: BoxDecoration(
              color: AppColors.borderDefault,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          Container(
            width: double.infinity,
            height: 12,
            decoration: BoxDecoration(
              color: AppColors.borderDefault,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          Container(
            width: 180,
            height: 12,
            decoration: BoxDecoration(
              color: AppColors.borderDefault,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
        ],
      ),
    );
  }
}
