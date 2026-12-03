import 'package:material_ui/material_ui.dart';

export '../utils/responsive.dart';

/// Spacing, radius, and sizing tokens for HireD UI (hire-d-ui skill).
class AppDimensions {
  AppDimensions._();

  // Spacing scale
  static const double space2 = 2;
  static const double space4 = 4;
  static const double space6 = 6;
  static const double space8 = 8;
  static const double space10 = 10;
  static const double space12 = 12;
  static const double space16 = 16;
  static const double space20 = 20;
  static const double space24 = 24;
  static const double space32 = 32;
  static const double space40 = 40;
  static const double space48 = 48;

  // Radii
  static const double radiusSm = 8;
  static const double radiusMd = 12;
  static const double radiusLg = 16;
  static const double radiusXl = 20;
  static const double radiusPill = 999;
  static const double radiusSheet = 28;

  // Component sizes
  static const double minTouchTarget = 48;
  static const double iconButtonTarget = 44;
  static const double buttonHeight = 52;
  static const double buttonHeightCompact = 40;
  static const double inputHeight = 52;
  static const double iconXs = 16;
  static const double iconSm = 20;
  static const double iconMd = 24;
  static const double iconLg = 32;
  static const double iconHero = 56;
  static const double mobilePrefixWidth = 76;
  static const double iconTileSize = 56;
  static const double progressBarHeight = 4;
  static const double progressBarRadius = 999;
  static const double otpBoxWidth = 48;
  static const double otpBoxHeight = 56;
  static const double otpBoxGap = 8;
  static const double otpBorderWidth = 1.5;
  static const double otpFocusRingWidth = 3;
  static const int otpLength = 6;
  static const int onboardingTotalSteps = 10;

  // Document / onboarding
  static const double appBarHeight = 64;
  static const double backButtonSize = 44;
  static const double iconBadgeSize = 72;
  static const double iconBadgeRadius = 20;
  static const double segmentGap = 6;
  static const double uploadSlotCompactHeight = 140;
  static const double uploadSlotRegularHeight = 180;
  static const double uploadSlotCompactIconCircle = 40;
  static const double uploadSlotRegularIconCircle = 48;
  static const double checkBadgeSize = 20;
  static const double checkboxSize = 24;
  static const double checkboxRadius = 6;
  static const double documentRowHeight = 44;
  static const double dashedBorderWidth = 1.5;
  static const double dashLength = 6;
  static const double dashGap = 4;
  static const double removeButtonSize = 32;
  static const double vehicleTypeTileHeight = 76;
  static const double vehicleTypeTileGap = 8;
  static const double vehicleTypeIconBadge = 12.8;
  static const double locationHeroSize = 56;
  static const double districtRowHeight = 52;
  static const double searchFieldHeight = 48;
  static const double sheetTopRadius = radiusSheet;
  static const double sheetGrabberWidth = 36;
  static const double sheetGrabberHeight = 4;
  static const int pincodeLength = 6;

  // Bottom nav
  static const double bottomNavHeight = 64;
  static const double bottomNavIconSize = 24;

  // Elevation
  static const List<BoxShadow> elevation1 = [
    BoxShadow(
      color: Color(0x0F1C1424),
      offset: Offset(0, 1),
      blurRadius: 3,
    ),
  ];
  static const List<BoxShadow> elevation2 = [
    BoxShadow(
      color: Color(0x1A1C1424),
      offset: Offset(0, 4),
      blurRadius: 12,
    ),
  ];
  static const List<BoxShadow> elevation3 = [
    BoxShadow(
      color: Color(0x291C1424),
      offset: Offset(0, 8),
      blurRadius: 24,
    ),
  ];

  // Screen insets
  static const double screenPaddingH = 16;
  static const double screenPaddingTop = 8;
  static const double screenPaddingBottom = 24;
  static const double bottomBarPaddingV = 12;
  static const double cardPadding = 16;
}
