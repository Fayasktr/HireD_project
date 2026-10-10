import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

/// Centered empty illustration + copy when the driver has no trips.
class TripsEmptyState extends StatelessWidget {
  const TripsEmptyState({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const _EmptyIllustration(),
            const SizedBox(height: AppDimensions.space24),
            Text(
              TripsStrings.emptyTitle,
              textAlign: TextAlign.center,
              style: AppTextStyles.titleLarge(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              TripsStrings.emptySubtitle,
              textAlign: TextAlign.center,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyIllustration extends StatelessWidget {
  const _EmptyIllustration();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.brandLight,
        shape: BoxShape.circle,
      ),
      child: SizedBox.square(
        dimension: 140,
        child: Stack(
          alignment: Alignment.center,
          children: [
            Icon(
              Icons.directions_car_filled_rounded,
              size: 48,
              color: AppColors.primary.withValues(alpha: 0.85),
            ),
            Positioned(
              bottom: 36,
              child: CustomPaint(
                size: const Size(56, 20),
                painter: _RouteArcPainter(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RouteArcPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(4, size.height - 4)
      ..quadraticBezierTo(size.width / 2, 0, size.width - 4, size.height - 4);

    final dashPaint = Paint()
      ..color = AppColors.borderStrong
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round;

    final metrics = path.computeMetrics().first;
    const dash = 4.0;
    const gap = 3.0;
    var distance = 0.0;
    while (distance < metrics.length) {
      final next = (distance + dash).clamp(0.0, metrics.length);
      canvas.drawPath(metrics.extractPath(distance, next), dashPaint);
      distance += dash + gap;
    }

    canvas.drawCircle(
      Offset(4, size.height - 4),
      4,
      Paint()..color = AppColors.success,
    );
    canvas.drawCircle(
      Offset(size.width - 4, size.height - 4),
      4,
      Paint()..color = AppColors.primary,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
