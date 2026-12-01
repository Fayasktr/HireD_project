import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:material_ui/material_ui.dart';

class AppTheme {
  AppTheme._();

  static OutlineInputBorder _inputBorder({
    Color color = AppColors.borderDefault,
    double width = 1,
  }) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      borderSide: BorderSide(color: color, width: width),
    );
  }

  static TextTheme get _textTheme => TextTheme(
        displayLarge: AppTextStyles.displayLarge(),
        displayMedium: AppTextStyles.displayMedium(),
        headlineLarge: AppTextStyles.titleLarge(),
        headlineMedium: AppTextStyles.titleLarge(),
        headlineSmall: AppTextStyles.titleMedium(),
        titleLarge: AppTextStyles.titleLarge(),
        titleMedium: AppTextStyles.titleMedium(),
        titleSmall: AppTextStyles.titleSmall(),
        bodyLarge: AppTextStyles.bodyLarge(),
        bodyMedium: AppTextStyles.bodyMedium(),
        bodySmall: AppTextStyles.caption(),
        labelLarge: AppTextStyles.buttonLarge(),
        labelMedium: AppTextStyles.fieldLabel(),
        labelSmall: AppTextStyles.overline(),
      );

  static ThemeData get lightTheme => ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: AppColors.bg,
        fontFamily: AppTextStyles.fontBody,
        colorScheme: const ColorScheme.light(
          primary: AppColors.primary,
          onPrimary: AppColors.onPrimary,
          error: AppColors.error,
          surface: AppColors.surface,
          onSurface: AppColors.textPrimary,
          onSurfaceVariant: AppColors.textSecondary,
          outline: AppColors.borderStrong,
          outlineVariant: AppColors.divider,
        ),
        textTheme: _textTheme,
        appBarTheme: AppBarTheme(
          backgroundColor: AppColors.bg,
          elevation: 0,
          scrolledUnderElevation: 0,
          foregroundColor: AppColors.textPrimary,
          titleTextStyle: AppTextStyles.titleSmall(),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: AppColors.surfaceAlt,
          contentPadding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
          hintStyle: AppTextStyles.bodyLarge(color: AppColors.textMuted),
          border: _inputBorder(),
          enabledBorder: _inputBorder(),
          focusedBorder: _inputBorder(color: AppColors.borderFocus, width: 1.5),
          errorBorder: _inputBorder(color: AppColors.errorText, width: 1.5),
          focusedErrorBorder:
              _inputBorder(color: AppColors.errorText, width: 1.5),
          errorStyle: AppTextStyles.errorCaption(),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: AppColors.primary,
            disabledBackgroundColor: AppColors.buttonDisabledFill,
            disabledForegroundColor: AppColors.buttonDisabledText,
            foregroundColor: AppColors.onPrimary,
            elevation: 0,
            minimumSize: const Size.fromHeight(AppDimensions.buttonHeight),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            textStyle: AppTextStyles.buttonLarge(),
          ),
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            foregroundColor: AppColors.textPrimary,
            side: const BorderSide(color: AppColors.borderStrong, width: 1.5),
            minimumSize: const Size.fromHeight(AppDimensions.buttonHeight),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            textStyle: AppTextStyles.buttonLarge(color: AppColors.textPrimary),
          ),
        ),
        snackBarTheme: SnackBarThemeData(
          backgroundColor: AppColors.brandDeep,
          contentTextStyle:
              AppTextStyles.bodyMedium(color: AppColors.onPrimary),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          ),
        ),
        dividerColor: AppColors.divider,
        dividerTheme: const DividerThemeData(
          color: AppColors.divider,
          thickness: 1,
          space: 1,
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: AppColors.surface,
          modalBarrierColor: AppColors.overlayScrim,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(
              top: Radius.circular(AppDimensions.radiusSheet),
            ),
          ),
        ),
      );
}
