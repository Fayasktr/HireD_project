import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:flutter/animation.dart';

/// Trip-flow names for the shared core motion kit, so existing trip widgets
/// keep their vocabulary while the implementation lives in `core/widgets`.
class TripMotion {
  TripMotion._();

  static const Duration fast = AppMotion.fast;
  static const Duration base = AppMotion.base;
  static const Duration slow = AppMotion.slow;

  static const Curve enter = AppMotion.enter;
  static const Curve emphasized = AppMotion.emphasized;

  static void tap() => AppMotion.tap();
  static void confirm() => AppMotion.confirm();
  static void success() => AppMotion.success();
}

typedef TripFadeSlide = FadeSlideIn;
typedef TripPressScale = PressScale;
typedef TripCountUpText = CountUpText;
