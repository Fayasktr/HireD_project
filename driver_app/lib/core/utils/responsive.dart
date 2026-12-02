import 'package:material_ui/material_ui.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';

/// Extension providing responsive dimensions that adapt across mobile screen
/// sizes using [ScreenUtil] when initialized, with a safe 1:1 fallback in unit tests.
extension ResponsiveNum on num {
  /// Responsive width (scaled according to design width 375dp).
  double get rW {
    try {
      return w;
    } catch (_) {
      return toDouble();
    }
  }

  /// Responsive height (scaled according to design height 812dp).
  double get rH {
    try {
      return h;
    } catch (_) {
      return toDouble();
    }
  }

  /// Responsive font size (scales with screen size and accessibility preferences).
  double get rSp {
    try {
      return sp;
    } catch (_) {
      return toDouble();
    }
  }

  /// Responsive radius (scales proportionally for rounded corners and circles).
  double get rR {
    try {
      return r;
    } catch (_) {
      return toDouble();
    }
  }
}

/// Helper methods for adaptive / responsive layout building.
class ResponsiveLayout {
  ResponsiveLayout._();

  /// Returns true if the screen width is small (e.g. <= 360dp, such as older devices or foldables).
  static bool isCompact(BuildContext context) {
    return MediaQuery.sizeOf(context).width < 360;
  }

  /// Returns true if the device is in landscape mode.
  static bool isLandscape(BuildContext context) {
    return MediaQuery.orientationOf(context) == Orientation.landscape;
  }
}
