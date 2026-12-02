import 'package:material_ui/material_ui.dart';

/// HireD driver-app color tokens (see `.cursor/skills/hire-d-ui/SKILL.md`).
class AppColors {
  AppColors._();

  // Brand
  static const Color primary = Color(0xFF6F2794);
  static const Color primaryDark = Color(0xFF56027B);
  static const Color brandAubergine = Color(0xFF4A1566);
  static const Color brandDeep = Color(0xFF230733);
  static const Color onPrimary = Color(0xFFFFFFFF);

  static const Color primaryHover = Color(0xFF5C1F7D);
  static const Color primaryActive = Color(0xFF4D1869);
  static const Color brandAccent = Color(0xFF9D4EDD);
  static const Color surfaceTint = Color(0xFF853EAA);
  static const Color brandLight = Color(0xFFF5EEF8);
  static const Color primaryFixed = Color(0xFFF6D9FF);
  static const Color primaryFixedDim = Color(0xFFE8B3FF);
  static const Color onPrimaryFixed = Color(0xFF310049);
  static const Color onPrimaryContainer = Color(0xFFE2A3FF);

  // Surfaces
  static const Color bg = Color(0xFFF7F5F9);
  static const Color background = bg;
  static const Color scaffoldBackground = bg;
  static const Color appBackground = bg;
  static const Color surface = Color(0xFFFFFFFF);
  static const Color surfaceCard = surface;
  static const Color surfaceAlt = Color(0xFFF1EEF5);
  static const Color surfaceSelected = Color(0x146F2794); // primary @ 8%
  static const Color surfaceBright = surface;
  static const Color surfaceDim = Color(0xFFE6E1EC);
  static const Color surfaceContainerLowest = surface;
  static const Color surfaceContainerLow = surfaceAlt;
  static const Color surfaceContainer = surfaceAlt;
  static const Color surfaceContainerHigh = Color(0xFFE6E1EC);
  static const Color surfaceContainerHighest = Color(0xFFD3CBDC);

  static const Color bottomNavBackground = surface;
  static const Color bottomNavBorder = Color(0xFFE6E1EC);
  static const Color tabInactive = Color(0xFF9D97A6);
  static const Color tabActive = primary;

  // Text
  static const Color textPrimary = Color(0xFF1C1424);
  static const Color onSurface = textPrimary;
  static const Color onBackground = textPrimary;
  static const Color textSecondary = Color(0xFF6B6476);
  static const Color onSurfaceVariant = textSecondary;
  static const Color textMuted = Color(0xFF9D97A6);
  static const Color textPlaceholder = textMuted;
  static const Color textDisabled = Color(0xFFC7C2CE);
  static const Color textLink = primary;
  static const Color outline = Color(0xFF6B6476);
  static const Color outlineVariant = Color(0xFFD3CBDC);

  static const Color inverseSurface = brandDeep;
  static const Color inverseOnSurface = onPrimary;
  static const Color snackbarBackground = brandDeep;
  static const Color snackbarText = onPrimary;

  // Borders
  static const Color borderSubtle = Color(0xFFE6E1EC);
  static const Color borderDefault = Color(0xFFE6E1EC);
  static const Color borderStrong = Color(0xFFD3CBDC);
  static const Color borderBrand = Color(0xFFD8B4E2);
  static const Color borderFocus = primary;
  static const Color divider = borderDefault;
  static const Color slateFill = surfaceAlt;

  static const Color errorOutline = Color(0x4DA52727);

  // Status — Success
  static const Color success = Color(0xFF136B41);
  static const Color successDark = Color(0xFF0F5534);
  static const Color successLight = Color(0xFFE6F6EE);
  static const Color successBorder = Color(0xFFB7E4C7);
  static const Color successText = Color(0xFF136B41);

  // Status — Warning
  static const Color warning = Color(0xFF8A5A14);
  static const Color warningDark = Color(0xFF6E4810);
  static const Color warningLight = Color(0xFFFFF6E5);
  static const Color warningBorder = Color(0xFFF5D9A8);
  static const Color warningText = Color(0xFF8A5A14);
  static const Color warningBannerFill = Color(0x24F59E0B);
  static const Color warningBannerBorder = Color(0x66F59E0B);

  // Status — Error
  static const Color error = Color(0xFFA52727);
  static const Color errorDark = Color(0xFF851F1F);
  static const Color errorRedM3 = Color(0xFFA52727);
  static const Color errorLight = Color(0xFFFDEBEB);
  static const Color errorContainer = errorLight;
  static const Color errorBorder = Color(0xFFF5C2C2);
  static const Color errorText = Color(0xFFA52727);
  static const Color errorFillTint = Color(0x0FA52727);

  // Status — Info
  static const Color info = Color(0xFF1F4F9E);
  static const Color infoDark = Color(0xFF183E7C);
  static const Color infoLight = Color(0xFFEAF1FD);
  static const Color infoBorder = Color(0xFFB7CBE8);
  static const Color infoText = Color(0xFF1F4F9E);
  static const Color infoFillTint = Color(0x1A1F4F9E);

  // Disabled / skeleton
  static const Color buttonDisabledFill = Color(0xFFECE9F0);
  static const Color buttonDisabledText = Color(0xFFB7B1C1);
  static const Color disabledBorder = Color(0xFFDDD8E4);
  static const Color skeletonBase = Color(0xFFECE8F2);
  static const Color skeletonHighlight = Color(0xFFF7F5FA);

  // Scrim
  static const Color modalScrim = Color(0x8C230733); // brandDeep @ 55%
  static const Color overlayScrim = modalScrim;
  static const Color dragHandle = borderStrong;

  // Keypad
  static const Color keypadBackground = surfaceAlt;
  static const Color keypadKey = surface;
  static const Color keypadText = textPrimary;

  static const Color uploadSlotBorder = borderStrong;
  static const Color otpFocusRing = Color(0x266F2794);

  // Chips
  static const Color chipBackground = surfaceAlt;
  static const Color chipText = textSecondary;
  static const Color chipSelectedBackground = surfaceSelected;
  static const Color chipSelectedText = primary;

  // Secondary (legacy M3 aliases — prefer status Info set for new UI)
  static const Color secondary = info;
  static const Color secondaryContainer = infoLight;
  static const Color secondaryFixed = infoLight;
  static const Color secondaryFixedDim = infoBorder;
  static const Color onSecondary = onPrimary;
  static const Color onSecondaryFixed = infoText;

  // India flag (mobile prefix)
  static const Color indiaFlagSaffron = Color(0xFFFF9933);
  static const Color indiaFlagWhite = Color(0xFFFFFFFF);
  static const Color indiaFlagGreen = Color(0xFF138808);
  static const Color indiaFlagNavy = Color(0xFF000080);

  /// Wallet summary card gradient — the only allowed gradient in the app.
  static const LinearGradient walletCardGradient = LinearGradient(
    begin: Alignment(-0.7, -0.7),
    end: Alignment(0.7, 0.7),
    colors: [primary, brandAubergine],
  );
}
