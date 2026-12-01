import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Bottom of the History list: pagination spinner, retry row, an
/// end-of-list note, or an idle spacer that keeps near-end scrolling alive.
class HistoryLoadMoreFooter extends StatelessWidget {
  const HistoryLoadMoreFooter({
    super.key,
    required this.loading,
    required this.error,
    required this.hasMore,
    required this.onRetry,
  });

  final bool loading;
  final bool error;
  final bool hasMore;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final Widget content;
    if (error) {
      content = _RetryRow(key: const ValueKey('error'), onRetry: onRetry);
    } else if (loading) {
      content = const _Spinner(key: ValueKey('loading'));
    } else if (hasMore) {
      // Keep a small scroll extent so near-end load-more can fire.
      content = const SizedBox(key: ValueKey('idle'), height: 48);
    } else {
      content = const _EndNote(key: ValueKey('end'));
    }

    return AnimatedSize(
      duration: AppMotion.base,
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: AnimatedSwitcher(
        duration: AppMotion.base,
        child: content,
      ),
    );
  }
}

class _Spinner extends StatelessWidget {
  const _Spinner({super.key});

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: AppDimensions.space16),
      child: Center(
        child: SizedBox(
          width: 24,
          height: 24,
          child: CircularProgressIndicator(
            strokeWidth: 2.5,
            strokeCap: StrokeCap.round,
            color: AppColors.primary,
          ),
        ),
      ),
    );
  }
}

class _RetryRow extends StatelessWidget {
  const _RetryRow({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            HistoryStrings.loadMoreError,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          TextButton(
            onPressed: () {
              AppMotion.tap();
              onRetry();
            },
            child: Text(
              HistoryStrings.loadMoreRetry,
              style: AppTextStyles.bodySmall(
                color: AppColors.primary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EndNote extends StatelessWidget {
  const _EndNote({super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(
            Icons.check_circle_outline_rounded,
            size: 16,
            color: AppColors.textMuted,
          ),
          const SizedBox(width: AppDimensions.space6),
          Text(
            HistoryStrings.allCaughtUp,
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
