import 'package:flutter/material.dart';
import 'app_colors.dart';

/// AppTextStyles defines the unified typography system and font hierarchy
/// for the HireD Driver application and associated surfaces.
///
/// Fonts:
/// - Headlines / Titles / Financial figures: 'Plus Jakarta Sans'
/// - Body / Captions / Buttons / Standard text: 'Inter'
/// - Codes / Mono numbers (OTP, Trip IDs): 'JetBrains Mono' or monospace
///
/// Designed with reusable static factory methods that accept custom colors,
/// weights, and letter spacings with sensible, design-system-aligned defaults.
class AppTextStyles {
  // Private constructor to prevent instantiation
  AppTextStyles._();

  // ---------------------------------------------------------------------------
  // FONT FAMILIES
  // ---------------------------------------------------------------------------
  static const String fontHeadline = 'Plus Jakarta Sans';
  static const String fontBody = 'Inter';
  static const String fontMono = 'JetBrains Mono';

  // ===========================================================================
  // 1. DISPLAY & LARGE METRICS (32px - 40px)
  // ===========================================================================
  /// Large balance display on Wallet (`₹4,105`), Keypad OTP entries (`32px` - `40px`).
  static TextStyle displayLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 36.0,
        height: 1.15,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.02,
      );

  /// Prominent screen hero values, e.g. Trip Completion payout `₹855` (`28px` - `32px`).
  static TextStyle displayMedium({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 28.0,
        height: 1.2,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.02,
      );

  // ===========================================================================
  // 2. HEADLINES & SCREEN TITLES (20px - 24px)
  // ===========================================================================
  /// Screen headers (e.g. "Welcome back", "Trip history", "Trip Details", "Verify your mobile number").
  static TextStyle titleLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 22.0,
        height: 1.28, // ~28px line-height
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.015,
      );

  /// Bottom sheet titles, dialog headings, modal headers (e.g. "Select district", "Log out?", "Raise a concern").
  static TextStyle titleMedium({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 18.0,
        height: 1.33, // ~24px line-height
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.01,
      );

  /// Card section headers, date cluster headers ("Today · Sat, 3 Oct", "Payout Breakdown", "Incident").
  static TextStyle titleSmall({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 16.0,
        height: 1.35,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.005,
      );

  // ===========================================================================
  // 3. BODY STYLES (14px - 15px)
  // ===========================================================================
  /// Primary body text, address locations, list items ("Marine Drive, Ernakulam", "Ramesh Kumar").
  static TextStyle bodyLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w500,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 15.0,
        height: height ?? 1.4, // ~21px line-height
        fontWeight: fontWeight,
        color: color,
      );

  /// Standard descriptive text, subheadings, helper text ("Add clear photos of the front and back").
  static TextStyle bodyMedium({
    Color color = AppColors.textSecondary,
    FontWeight fontWeight = FontWeight.w400,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 14.0,
        height: height ?? 1.42, // ~20px line-height
        fontWeight: fontWeight,
        color: color,
      );

  /// Compact body text for cards, timelines, and info banners ("Checked with the customer. Closed by admin").
  static TextStyle bodySmall({
    Color color = AppColors.textSecondary,
    FontWeight fontWeight = FontWeight.w400,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 13.0,
        height: height ?? 1.38, // ~18px line-height
        fontWeight: fontWeight,
        color: color,
      );

  // ===========================================================================
  // 4. BUTTONS & INTERACTIVE LABELS (13px - 15px)
  // ===========================================================================
  /// Full-width primary CTA button labels ("Start trip", "Verify and close trip", "Log in").
  static TextStyle buttonLarge({
    Color color = AppColors.onPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 15.0,
        height: 1.2,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.01,
      );

  /// Secondary actions, card buttons, bottom sheet action links ("View details", "Add expense", "Raise a concern").
  static TextStyle buttonMedium({
    Color color = AppColors.primary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 14.0,
        height: 1.2,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.01,
      );

  /// Filter chips ("All", "Closed", "Issues"), time pill labels ("This month").
  static TextStyle chipLabel({
    Color color = AppColors.chipText,
    FontWeight fontWeight = FontWeight.w600,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 13.0,
        height: 1.2,
        fontWeight: fontWeight,
        color: color,
      );

  // ===========================================================================
  // 5. STATUS BADGES & OVERLINES (11px - 12px)
  // ===========================================================================
  /// All-caps status pills ("ASSIGNED", "ONGOING", "CLOSED", "UNDER REVIEW", "REASSIGNED").
  static TextStyle statusBadge({
    Color color = AppColors.primary,
    FontWeight fontWeight = FontWeight.w700,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 11.0,
        height: 1.1,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: 0.04,
      );

  /// Overlines and small meta tags ("STEP 1 OF 4", "TODAY · 10:30 AM", "CURRENT TRIP").
  static TextStyle overline({
    Color color = AppColors.textMuted,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 11.0,
        height: 1.2,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.05,
      );

  // ===========================================================================
  // 6. CAPTIONS & HELPER LABELS (12px)
  // ===========================================================================
  /// Field labels, helper notes, timestamps ("As shown on your registration certificate", "10:34 AM").
  static TextStyle caption({
    Color color = AppColors.textMuted,
    FontWeight fontWeight = FontWeight.w500,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 12.0,
        height: height ?? 1.33, // ~16px line-height
        fontWeight: fontWeight,
        color: color,
      );

  /// Compact alert/validation error text ("Incorrect OTP. Check the code and try again", "Passwords do not match").
  static TextStyle errorCaption({
    Color color = AppColors.errorText,
    FontWeight fontWeight = FontWeight.w500,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 12.0,
        height: 1.33,
        fontWeight: fontWeight,
        color: color,
      );

  // ===========================================================================
  // 7. MONOSPACE / DATA CODES (Trip IDs, Currency, OTPs)
  // ===========================================================================
  /// Large single-digit OTP boxes on trip closure and phone auth (`28px` - `32px`).
  static TextStyle otpDigit({
    Color color = AppColors.primary,
    FontWeight fontWeight = FontWeight.w700,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 28.0,
        height: 1.1,
        fontWeight: fontWeight,
        color: color,
      );

  /// Prominent Trip ID tag, vehicle registration number ("#HD-1024", "KL 07 AB 1234").
  static TextStyle dataMono({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double fontSize = 14.0,
  }) =>
      TextStyle(
        fontFamily: fontMono,
        fontSize: fontSize,
        height: 1.25,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: 0.02,
      );
}
