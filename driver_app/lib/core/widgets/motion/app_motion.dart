import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// App-wide motion + haptic tokens so every feature animates with the same
/// rhythm. Feature code should depend on this (core) instead of re-declaring
/// durations or curves.
class AppMotion {
  AppMotion._();

  static const Duration fast = Duration(milliseconds: 160);
  static const Duration base = Duration(milliseconds: 260);
  static const Duration slow = Duration(milliseconds: 450);

  static const Curve enter = Curves.easeOutCubic;
  static const Curve emphasized = Curves.easeOutBack;

  /// Light tick for taps on secondary controls.
  static void tap() => HapticFeedback.selectionClick();

  /// Confirms a primary action (start, close, call).
  static void confirm() => HapticFeedback.lightImpact();

  /// Marks a completed outcome (trip finished).
  static void success() => HapticFeedback.mediumImpact();
}

/// Fades + lifts [child] into place. Use [index] to stagger siblings.
///
/// Driven by a single controller (no timers), and skipped entirely when the
/// platform asks to reduce motion.
class FadeSlideIn extends StatefulWidget {
  const FadeSlideIn({
    super.key,
    required this.child,
    this.index = 0,
    this.dy = 16,
  });

  final Widget child;

  /// Position in a staggered group (capped to keep the sequence short).
  final int index;

  /// Initial downward offset in logical pixels.
  final double dy;

  @override
  State<FadeSlideIn> createState() => _FadeSlideInState();
}

class _FadeSlideInState extends State<FadeSlideIn>
    with SingleTickerProviderStateMixin {
  static const Duration _stagger = Duration(milliseconds: 70);

  late final AnimationController _controller;
  late final Animation<double> _progress;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    final step = widget.index.clamp(0, 8);
    final delay = _stagger * step;
    final total = AppMotion.slow + delay;
    _controller = AnimationController(vsync: this, duration: total);
    _progress = CurvedAnimation(
      parent: _controller,
      curve: Interval(
        delay.inMilliseconds / total.inMilliseconds,
        1,
        curve: AppMotion.enter,
      ),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.value = 1;
    } else {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: FadeTransition(
        opacity: _progress,
        child: AnimatedBuilder(
          animation: _progress,
          builder: (context, child) => Transform.translate(
            offset: Offset(0, (1 - _progress.value) * widget.dy),
            child: child,
          ),
          child: widget.child,
        ),
      ),
    );
  }
}

/// Gentle scale-down while a pointer is pressed on [child].
///
/// Uses a raw [Listener], so it never steals taps from the buttons inside.
class PressScale extends StatefulWidget {
  const PressScale({
    super.key,
    required this.child,
    this.enabled = true,
    this.pressedScale = 0.97,
  });

  final Widget child;
  final bool enabled;
  final double pressedScale;

  @override
  State<PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<PressScale> {
  bool _pressed = false;

  void _set(bool value) {
    if (!widget.enabled || _pressed == value) return;
    setState(() => _pressed = value);
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.enabled) return widget.child;
    return Listener(
      onPointerDown: (_) => _set(true),
      onPointerUp: (_) => _set(false),
      onPointerCancel: (_) => _set(false),
      child: RepaintBoundary(
        child: AnimatedScale(
          scale: _pressed ? widget.pressedScale : 1,
          duration: AppMotion.fast,
          curve: Curves.easeOut,
          child: widget.child,
        ),
      ),
    );
  }
}

/// Counts a currency amount up from zero — used for the payout reveal.
class CountUpText extends StatelessWidget {
  const CountUpText({
    super.key,
    required this.value,
    required this.style,
    this.prefix = '₹',
    this.duration = const Duration(milliseconds: 900),
  });

  final double value;
  final TextStyle style;
  final String prefix;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: reduce ? value : 0, end: value),
      duration: reduce ? Duration.zero : duration,
      curve: Curves.easeOutCubic,
      builder: (context, v, _) =>
          Text('$prefix${v.round()}', style: style),
    );
  }
}
