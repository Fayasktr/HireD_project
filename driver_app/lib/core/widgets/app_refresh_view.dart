import 'package:driver_app/config/theme/app_colors.dart';
import 'package:material_ui/material_ui.dart';

/// Shared pull-to-refresh shell for tab/page bodies.
///
/// Always uses overscroll-friendly physics so drag-to-refresh works even when
/// content is shorter than the viewport.
///
/// Set [fillViewport] when [child] needs the full viewport height (e.g. a
/// centered empty or error body). Leave it false for growing content that
/// should scroll naturally (e.g. a calendar column).
class AppRefreshView extends StatelessWidget {
  const AppRefreshView({
    super.key,
    required this.onRefresh,
    required this.child,
    this.padding,
    this.fillViewport = false,
  });

  final Future<void> Function() onRefresh;
  final Widget child;
  final EdgeInsetsGeometry? padding;

  /// When true, [child] is laid out at least as tall as the viewport.
  final bool fillViewport;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: onRefresh,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverPadding(
            padding: padding ?? EdgeInsets.zero,
            sliver: fillViewport
                ? SliverFillRemaining(
                    hasScrollBody: false,
                    child: child,
                  )
                : SliverToBoxAdapter(child: child),
          ),
        ],
      ),
    );
  }
}
