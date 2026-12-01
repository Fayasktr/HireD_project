import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:material_ui/material_ui.dart';

/// Cross-fades between screen states (loading → content → error …).
///
/// Give [stateKey] a distinct value per state (and per filter, if a filter
/// should replay the entrance). Children fill the available space, so lists
/// and refresh views inside keep their full-height layout.
class AppStateSwitcher extends StatelessWidget {
  const AppStateSwitcher({
    super.key,
    required this.stateKey,
    required this.child,
    this.duration = AppMotion.base,
  });

  final Object stateKey;
  final Widget child;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return AnimatedSwitcher(
      duration: reduce ? Duration.zero : duration,
      switchInCurve: Curves.easeOut,
      switchOutCurve: Curves.easeIn,
      layoutBuilder: (current, previous) => Stack(
        fit: StackFit.expand,
        children: [...previous, ?current],
      ),
      transitionBuilder: (child, animation) =>
          FadeTransition(opacity: animation, child: child),
      child: KeyedSubtree(key: ValueKey(stateKey), child: child),
    );
  }
}
