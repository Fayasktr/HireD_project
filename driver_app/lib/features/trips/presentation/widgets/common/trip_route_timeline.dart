import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Pickup → drop timeline shared by the trip card, details, completion and
/// the report so the route always reads the same way.
class TripRouteTimeline extends StatelessWidget {
  const TripRouteTimeline({
    super.key,
    required this.pickup,
    required this.drop,
    this.pickupCaption,
    this.dropCaption,
    this.compact = false,
    this.showLabels = true,
  });

  final String pickup;
  final String drop;

  /// Secondary line under the pickup (e.g. “Started 10:34”).
  final String? pickupCaption;

  /// Secondary line under the drop (e.g. “Closed 11:20”).
  final String? dropCaption;

  /// Tighter spacing/typography for list cards.
  final bool compact;

  /// Show the PICKUP / DROP overlines.
  final bool showLabels;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _Stop(
          label: TripsStrings.pickupLabel,
          address: pickup,
          caption: pickupCaption,
          isDrop: false,
          isLast: false,
          compact: compact,
          showLabel: showLabels,
        ),
        _Stop(
          label: TripsStrings.dropLabel,
          address: drop,
          caption: dropCaption,
          isDrop: true,
          isLast: true,
          compact: compact,
          showLabel: showLabels,
        ),
      ],
    );
  }
}

class _Stop extends StatelessWidget {
  const _Stop({
    required this.label,
    required this.address,
    required this.isDrop,
    required this.isLast,
    required this.compact,
    required this.showLabel,
    this.caption,
  });

  final String label;
  final String address;
  final String? caption;
  final bool isDrop;
  final bool isLast;
  final bool compact;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final gap = compact ? AppDimensions.space12 : AppDimensions.space16;
    final addressStyle = compact
        ? AppTextStyles.bodyMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          )
        : AppTextStyles.bodyLarge(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          );

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 24,
            child: Column(
              children: [
                _Marker(isDrop: isDrop),
                if (!isLast)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: CustomPaint(
                        painter: _DashedLinePainter(
                          color: AppColors.borderStrong,
                        ),
                        child: const SizedBox(width: 2, height: double.infinity),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : gap),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (showLabel)
                    Text(
                      label,
                      style: AppTextStyles.overline(color: AppColors.textMuted),
                    ),
                  if (showLabel) const SizedBox(height: 2),
                  Text(address, style: addressStyle),
                  if (caption != null && caption!.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      caption!,
                      style: AppTextStyles.caption(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Marker extends StatelessWidget {
  const _Marker({required this.isDrop});

  final bool isDrop;

  @override
  Widget build(BuildContext context) {
    if (isDrop) {
      return Container(
        width: 24,
        height: 24,
        decoration: const BoxDecoration(
          color: AppColors.brandLight,
          shape: BoxShape.circle,
        ),
        child: const Icon(
          Icons.place_rounded,
          size: 16,
          color: AppColors.primary,
        ),
      );
    }
    return Container(
      width: 24,
      height: 24,
      decoration: const BoxDecoration(
        color: AppColors.successLight,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Container(
          width: 10,
          height: 10,
          decoration: const BoxDecoration(
            color: AppColors.success,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );
  }
}

class _DashedLinePainter extends CustomPainter {
  const _DashedLinePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1.5
      ..style = PaintingStyle.stroke;
    const dash = 4.0;
    const gap = 3.0;
    var y = 0.0;
    final x = size.width / 2;
    while (y < size.height) {
      final end = (y + dash).clamp(0.0, size.height);
      canvas.drawLine(Offset(x, y), Offset(x, end), paint);
      y += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant _DashedLinePainter oldDelegate) =>
      oldDelegate.color != color;
}
