import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/issue_strip.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/outcome_badge.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:material_ui/material_ui.dart';

/// Single trip row on the Trip history list.
class TripHistoryCard extends StatelessWidget {
  const TripHistoryCard({
    super.key,
    required this.viewModel,
    this.dateHeader,
    this.onTap,
  });

  /// Optional group label above the card (e.g. "Today · Sat, 3 Oct").
  final String? dateHeader;
  final HistoryTripViewModel viewModel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      spacing: AppDimensions.space12,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (dateHeader != null) _DateHeader(label: dateHeader!),
        Semantics(
          button: true,
          label: viewModel.semanticLabel,
          child: AppSurfaceCard(
            onTap: onTap,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        viewModel.tripCodeLabel,
                        style: AppTextStyles.dataMono(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: AppDimensions.space8),
                    OutcomeBadge(presentation: viewModel.outcome),
                  ],
                ),
                const SizedBox(height: AppDimensions.space6),
                Row(
                  children: [
                    const Icon(
                      Icons.calendar_today_outlined,
                      size: 16,
                      color: AppColors.textSecondary,
                    ),
                    const SizedBox(width: AppDimensions.space8),
                    Expanded(
                      child: Text(
                        viewModel.scheduleLabel,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.w500,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space12),
                _RouteColumn(
                  origin: viewModel.pickup,
                  destination: viewModel.destination,
                ),
                if (viewModel.issueStrip != null) ...[
                  const SizedBox(height: AppDimensions.space12),
                  IssueStrip(data: viewModel.issueStrip!),
                ],
                const SizedBox(height: AppDimensions.space12),
                const Divider(
                  height: 1,
                  thickness: 1,
                  color: AppColors.divider,
                ),
                const SizedBox(height: AppDimensions.space12),
                _PayoutFooter(
                  text: viewModel.payoutText,
                  textColor: viewModel.payoutTextColor,
                  icon: viewModel.payoutIcon,
                  iconColor: viewModel.payoutIconColor,
                  onDetailsTap: onTap,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _DateHeader extends StatelessWidget {
  const _DateHeader({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: AppDimensions.space4),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: const BoxDecoration(
              color: AppColors.primary,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          Text(
            label,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

/// Hollow origin → filled destination with a dashed connector (skill).
class _RouteColumn extends StatelessWidget {
  const _RouteColumn({required this.origin, required this.destination});

  final String origin;
  final String destination;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _RoutePoint(
          text: origin,
          marker: const _RouteDot(filled: false),
          showConnector: true,
        ),
        _RoutePoint(
          text: destination,
          marker: const _RouteDot(filled: true),
          showConnector: false,
        ),
      ],
    );
  }
}

class _RoutePoint extends StatelessWidget {
  const _RoutePoint({
    required this.text,
    required this.marker,
    required this.showConnector,
  });

  final String text;
  final Widget marker;
  final bool showConnector;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: AppDimensions.iconXs,
            child: Column(
              children: [
                SizedBox(
                  height: AppDimensions.space20,
                  child: Center(child: marker),
                ),
                if (showConnector)
                  const Expanded(child: _DashedConnector()),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(
                bottom: showConnector ? AppDimensions.space8 : 0,
              ),
              child: Text(
                text,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RouteDot extends StatelessWidget {
  const _RouteDot({required this.filled});

  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 10,
      height: 10,
      decoration: BoxDecoration(
        color: filled ? AppColors.textPrimary : AppColors.surface,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.borderStrong, width: 1.5),
      ),
    );
  }
}

class _DashedConnector extends StatelessWidget {
  const _DashedConnector();

  @override
  Widget build(BuildContext context) {
    // Prefer finite intrinsics; SizedBox.expand breaks IntrinsicHeight.
    return const CustomPaint(
      painter: _VerticalDashPainter(),
      size: Size(2, 0),
    );
  }
}

class _VerticalDashPainter extends CustomPainter {
  const _VerticalDashPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const dash = 3.0;
    const gap = 3.0;
    final paint = Paint()
      ..color = AppColors.borderStrong
      ..strokeWidth = 1.5;
    final x = size.width / 2;
    var y = 0.0;
    while (y < size.height) {
      final end = (y + dash).clamp(0.0, size.height);
      canvas.drawLine(Offset(x, y), Offset(x, end), paint);
      y += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _PayoutFooter extends StatelessWidget {
  const _PayoutFooter({
    required this.text,
    required this.textColor,
    required this.icon,
    required this.iconColor,
    this.onDetailsTap,
  });

  final String text;
  final Color textColor;
  final IconData icon;
  final Color iconColor;
  final VoidCallback? onDetailsTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 20,
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Icon(icon, size: 16, color: iconColor),
                const SizedBox(width: AppDimensions.space6),
                Expanded(
                  child: Text(
                    text,
                    style: AppTextStyles.bodySmall(
                      color: textColor,
                      fontWeight: FontWeight.w600,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          InkWell(
            onTap: onDetailsTap,
            borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space4,
                vertical: AppDimensions.space2,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    HistoryStrings.detailsAction,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const Icon(
                    Icons.chevron_right,
                    size: 16,
                    color: AppColors.primary,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
