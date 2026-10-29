import 'package:flutter/material.dart';

class AppColors {
  AppColors._();

  // ===========================================================================
  // 1. PRIMARY & BRAND TOKENS
  // ===========================================================================
  /// Primary signature brand color (#6F2794). Used for primary buttons, active highlights, key CTAs.
  static const Color primary = Color(0xFF6F2794);

  /// Dark brand hue (#56027B / #4A1566) for high contrast and deep accents.
  static const Color primaryDark = Color(0xFF56027B);
  static const Color brandAubergine = Color(0xFF4A1566);
  static const Color brandDeep = Color(0xFF230733);

  /// Interactive state colors for primary actions.
  static const Color primaryHover = Color(0xFF5C1F7D);
  static const Color primaryActive = Color(0xFF4D1869);

  /// Accent and vibrant tints (#9D4EDD / #853EAA) used in progress meters, sliders, and charts.
  static const Color brandAccent = Color(0xFF9D4EDD);
  static const Color surfaceTint = Color(0xFF853EAA);

  /// Soft brand lavenders (#F5EEF8 / #F6D9FF) for badges, selection cards, and icon containers.
  static const Color brandLight = Color(0xFFF5EEF8);
  static const Color primaryFixed = Color(0xFFF6D9FF);
  static const Color primaryFixedDim = Color(0xFFE8B3FF);
  static const Color onPrimaryFixed = Color(0xFF310049);
  static const Color onPrimaryContainer = Color(0xFFE2A3FF);

  /// Text / icon color on top of primary buttons or banners.
  static const Color onPrimary = Color(0xFFFFFFFF);

  // ===========================================================================
  // 2. SECONDARY & ACCENT TOKENS
  // ===========================================================================
  static const Color secondary = Color(0xFF0051D5);
  static const Color secondaryContainer = Color(0xFF316BF3);
  static const Color secondaryFixed = Color(0xFFDBE1FF);
  static const Color secondaryFixedDim = Color(0xFFB4C5FF);
  static const Color onSecondary = Color(0xFFFFFFFF);
  static const Color onSecondaryFixed = Color(0xFF00174B);

  // ===========================================================================
  // 3. BACKGROUNDS & SURFACES
  // ===========================================================================
  /// Canvas screen background (#FAF8FF / #F7F8FC / #F8FAFC).
  static const Color background = Color(0xFFFAF8FF);
  static const Color scaffoldBackground = Color(0xFFF7F8FC);
  static const Color appBackground = Color(0xFFF8FAFC);

  /// Card, sheet, and surface containers.
  static const Color surface = Color(0xFFFAF8FF);
  static const Color surfaceBright = Color(0xFFFAF8FF);
  static const Color surfaceDim = Color(0xFFD2D9F4);
  static const Color surfaceCard = Color(0xFFFFFFFF);
  static const Color surfaceContainerLowest = Color(0xFFFFFFFF);
  static const Color surfaceContainerLow = Color(0xFFF2F3FF);
  static const Color surfaceContainer = Color(0xFFEAEDFF);
  static const Color surfaceContainerHigh = Color(0xFFE2E7FF);
  static const Color surfaceContainerHighest = Color(0xFFDAE2FD);

  /// Bottom navigation and app bar surfaces.
  static const Color bottomNavBackground = Color(0xFFFAF9FB);
  static const Color bottomNavBorder = Color(0xFFEFE9F1);
  static const Color tabInactive = Color(0xFF7C588D);
  static const Color tabActive = Color(0xFF161019);

  // ===========================================================================
  // 4. NEUTRALS & TYPOGRAPHY
  // ===========================================================================
  /// High-emphasis headings and titles (#0F172A / #131B2E).
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color onSurface = Color(0xFF131B2E);
  static const Color onBackground = Color(0xFF131B2E);

  /// Secondary body text, subtitles, and labels (#475569 / #4D4350).
  static const Color textSecondary = Color(0xFF475569);
  static const Color onSurfaceVariant = Color(0xFF4D4350);

  /// Muted captions, placeholders, and inactive elements (#94A3B8 / #7F7382).
  static const Color textMuted = Color(0xFF94A3B8);
  static const Color textPlaceholder = Color(0xFF94A3B8);
  static const Color textDisabled = Color(0xFF94A3B8);
  static const Color outline = Color(0xFF7F7382);
  static const Color outlineVariant = Color(0xFFD0C2D2);

  /// Inverse surfaces (e.g. snackbar background #0F172A / #283044).
  static const Color inverseSurface = Color(0xFF0F172A);
  static const Color inverseOnSurface = Color(0xFFEEF0FF);
  static const Color snackbarBackground = Color(0xFF0F172A);
  static const Color snackbarText = Color(0xFFFFFFFF);

  // ===========================================================================
  // 5. BORDERS & DIVIDERS
  // ===========================================================================
  static const Color borderSubtle = Color(0xFFE2E8F0);
  static const Color borderDefault = Color(0xFFE2E8F0);
  static const Color borderStrong = Color(0xFFCBD5E1);
  static const Color borderBrand = Color(0xFFD8B4E2);
  static const Color divider = Color(0xFFE2E8F0);

  /// Neutral slate fill for chips and quoted message blocks (`#F1F5F9`).
  static const Color slateFill = Color(0xFFF1F5F9);

  /// Emergency card outline, error tint at ~30% (rgba(239, 68, 68, 0.30)).
  static const Color errorOutline = Color(0x4DEF4444);

  // ===========================================================================
  // 6. FUNCTIONAL & STATUS COLORS
  // ===========================================================================
  // --- Success (Verified / Active / Closed / Credited) ---
  static const Color success = Color(0xFF10B981);
  static const Color successDark = Color(0xFF047857);
  static const Color successLight = Color(0xFFECFDF5);
  static const Color successBorder = Color(0xFFA7F3D0);
  static const Color successText = Color(0xFF065F46);

  // --- Warning (Pending / Ongoing / In Review / Attention) ---
  static const Color warning = Color(0xFFF59E0B);
  static const Color warningDark = Color(0xFFB45309);
  static const Color warningLight = Color(0xFFFEF3C7);
  static const Color warningBorder = Color(0xFFFDE68A);
  static const Color warningText = Color(0xFF92400E);
  static const Color warningBannerFill = Color(0x24F59E0B); // rgba(245, 158, 11, 0.14)
  static const Color warningBannerBorder = Color(0x66F59E0B); // rgba(245, 158, 11, 0.40)

  // --- Error & Alert (Wrong OTP / Locked / Rejected / Emergency) ---
  static const Color error = Color(0xFFEF4444);
  static const Color errorDark = Color(0xFFB91C1C);
  static const Color errorRedM3 = Color(0xFFBA1A1A);
  static const Color errorLight = Color(0xFFFEF2F2);
  static const Color errorContainer = Color(0xFFFFDAD6);
  static const Color errorBorder = Color(0xFFFECACA);
  static const Color errorText = Color(0xFF991B1B);
  static const Color errorFillTint = Color(0x0FEF4444); // rgba(239, 68, 68, 0.06)

  // --- Info & Received ---
  static const Color info = Color(0xFF3B82F6);
  static const Color infoDark = Color(0xFF1D4ED8);
  static const Color infoLight = Color(0xFFEFF6FF);
  static const Color infoBorder = Color(0xFFBFDBFE);
  static const Color infoText = Color(0xFF1E40AF);
  static const Color infoFillTint = Color(0x1A2563EB); // rgba(37, 99, 235, 0.10)

  // ===========================================================================
  // 7. COMPONENT-SPECIFIC TOKENS
  // ===========================================================================
  // --- Disabled State ---
  static const Color buttonDisabledFill = Color(0xFFE2E8F0);
  static const Color buttonDisabledText = Color(0xFF94A3B8);

  // --- Scrim & Overlays ---
  static const Color modalScrim = Color(0x730F172A); // rgba(15, 23, 42, 0.45)
  static const Color dragHandle = Color(0xFFCBD5E1);

  // --- Numeric Keypad ---
  static const Color keypadBackground = Color(0xFFD1D5DB);
  static const Color keypadKey = Color(0xFFFFFFFF);
  static const Color keypadText = Color(0xFF0F172A);

  /// Dashed outline of empty document upload slots (primary @ 80%).
  static const Color uploadSlotBorder = Color(0xCC6F2794);

  /// Focus ring around active OTP cells (primary @ 15%).
  static const Color otpFocusRing = Color(0x266F2794);

  // --- Badges & Chips ---
  static const Color chipBackground = Color(0xFFEFE9F1);
  static const Color chipText = Color(0xFF475569);
  static const Color chipSelectedBackground = Color(0xFF6F2794);
  static const Color chipSelectedText = Color(0xFFFFFFFF);

  // --- India flag (mobile prefix) ---
  static const Color indiaFlagSaffron = Color(0xFFFF9933);
  static const Color indiaFlagWhite = Color(0xFFFFFFFF);
  static const Color indiaFlagGreen = Color(0xFF138808);
  static const Color indiaFlagNavy = Color(0xFF000080);
}