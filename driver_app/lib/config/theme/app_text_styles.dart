import 'package:material_ui/material_ui.dart';
import 'app_colors.dart';

/// HireD typography — Plus Jakarta Sans / Inter / JetBrains Mono.
class AppTextStyles {
  AppTextStyles._();

  static const String fontHeadline = 'Plus Jakarta Sans';
  static const String fontBody = 'Inter';
  static const String fontMono = 'JetBrains Mono';

  /// Display 32/40 — wallet / payout heroes.
  static TextStyle displayLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 32,
        height: 40 / 32,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.02 * 32,
      );

  static TextStyle displayMedium({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      displayLarge(color: color, fontWeight: fontWeight, letterSpacing: letterSpacing);

  /// H1 24/32
  static TextStyle titleLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 24,
        height: 32 / 24,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? -0.01 * 24,
      );

  /// H2 20/28
  static TextStyle titleMedium({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w700,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 20,
        height: 28 / 20,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing,
      );

  /// H3 17/24
  static TextStyle titleSmall({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontHeadline,
        fontSize: 17,
        height: 24 / 17,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing,
      );

  /// Body L 16/24
  static TextStyle bodyLarge({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w400,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 16,
        height: height ?? 24 / 16,
        fontWeight: fontWeight,
        color: color,
      );

  /// Body M 14/20
  static TextStyle bodyMedium({
    Color color = AppColors.textSecondary,
    FontWeight fontWeight = FontWeight.w400,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 14,
        height: height ?? 20 / 14,
        fontWeight: fontWeight,
        color: color,
      );

  /// Field label 13/18
  static TextStyle bodySmall({
    Color color = AppColors.textSecondary,
    FontWeight fontWeight = FontWeight.w500,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 13,
        height: height ?? 18 / 13,
        fontWeight: fontWeight,
        color: color,
      );

  static TextStyle fieldLabel({
    Color color = AppColors.textSecondary,
    FontWeight fontWeight = FontWeight.w500,
  }) =>
      bodySmall(color: color, fontWeight: fontWeight);

  static TextStyle buttonLarge({
    Color color = AppColors.onPrimary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 13,
        height: 18 / 13,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.01 * 13,
      );

  static TextStyle buttonMedium({
    Color color = AppColors.primary,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 13,
        height: 18 / 13,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.01 * 13,
      );

  static TextStyle chipLabel({
    Color color = AppColors.chipText,
    FontWeight fontWeight = FontWeight.w600,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 12,
        height: 16 / 12,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: 0.01 * 12,
      );

  static TextStyle statusBadge({
    Color color = AppColors.primary,
    FontWeight fontWeight = FontWeight.w600,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 12,
        height: 16 / 12,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: 0.01 * 12,
      );

  static TextStyle overline({
    Color color = AppColors.textMuted,
    FontWeight fontWeight = FontWeight.w600,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 11,
        height: 14 / 11,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: letterSpacing ?? 0.06 * 11,
      );

  static TextStyle caption({
    Color color = AppColors.textMuted,
    FontWeight fontWeight = FontWeight.w400,
    double? height,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 12,
        height: height ?? 16 / 12,
        fontWeight: fontWeight,
        color: color,
      );

  static TextStyle errorCaption({
    Color color = AppColors.errorText,
    FontWeight fontWeight = FontWeight.w500,
  }) =>
      TextStyle(
        fontFamily: fontBody,
        fontSize: 14,
        height: 20 / 14,
        fontWeight: fontWeight,
        color: color,
      );

  /// Mono L 20/28 — OTP
  static TextStyle otpDigit({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w600,
  }) =>
      TextStyle(
        fontFamily: fontMono,
        fontSize: 20,
        height: 28 / 20,
        fontWeight: fontWeight,
        color: color,
        letterSpacing: 0.02 * 20,
      );

  /// Mono M 14/20
  static TextStyle dataMono({
    Color color = AppColors.textPrimary,
    FontWeight fontWeight = FontWeight.w500,
    double fontSize = 14,
  }) =>
      TextStyle(
        fontFamily: fontMono,
        fontSize: fontSize,
        height: 20 / 14,
        fontWeight: fontWeight,
        color: color,
      );
}
