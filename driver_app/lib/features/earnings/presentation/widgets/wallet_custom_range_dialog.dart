import 'dart:math' as math;

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Shows the custom transaction range picker as a centered dialog (not a
/// full-screen route), styled for the HireD wallet surface.
Future<DateTimeRange?> showWalletCustomRangeDialog({
  required BuildContext context,
  required DateTime firstDate,
  required DateTime lastDate,
  DateTimeRange? initialDateRange,
}) {
  return showDialog<DateTimeRange>(
    context: context,
    barrierColor: AppColors.textPrimary.withValues(alpha: 0.45),
    builder: (dialogContext) {
      final screen = MediaQuery.sizeOf(dialogContext);
      final width = math.min(400.0, screen.width - (AppDimensions.screenPaddingH * 2));
      final height = math.min(560.0, screen.height * 0.78);

      // Constrain MediaQuery so Material uses the compact dialog layout
      // instead of the mobile full-screen range picker.
      return MediaQuery(
        data: MediaQuery.of(dialogContext).copyWith(size: Size(width, height)),
        child: Theme(
          data: _pickerTheme(dialogContext),
          child: DateRangePickerDialog(
            firstDate: firstDate,
            lastDate: lastDate,
            currentDate: lastDate,
            initialDateRange: initialDateRange,
            helpText: EarningsStrings.customRangeHelp,
            cancelText: EarningsStrings.customRangeCancel,
            confirmText: EarningsStrings.customRangeApply,
            saveText: EarningsStrings.customRangeApply,
            fieldStartHintText: EarningsStrings.customRangeStartHint,
            fieldEndHintText: EarningsStrings.customRangeEndHint,
            fieldStartLabelText: EarningsStrings.customRangeStartLabel,
            fieldEndLabelText: EarningsStrings.customRangeEndLabel,
          ),
        ),
      );
    },
  );
}

ThemeData _pickerTheme(BuildContext context) {
  final base = Theme.of(context);
  return base.copyWith(
    colorScheme: base.colorScheme.copyWith(
      primary: AppColors.primary,
      onPrimary: AppColors.onPrimary,
      surface: AppColors.surfaceCard,
      onSurface: AppColors.textPrimary,
      onSurfaceVariant: AppColors.textSecondary,
      outline: AppColors.borderDefault,
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: AppColors.surfaceCard,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.sheetTopRadius),
        side: const BorderSide(color: AppColors.borderSubtle),
      ),
      insetPadding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
        vertical: AppDimensions.space24,
      ),
    ),
    textTheme: base.textTheme.copyWith(
      headlineLarge: AppTextStyles.titleLarge(color: AppColors.onPrimary),
      headlineSmall: AppTextStyles.titleMedium(color: AppColors.textPrimary),
      titleSmall: AppTextStyles.titleSmall(color: AppColors.textSecondary),
      bodyLarge: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
      bodySmall: AppTextStyles.caption(color: AppColors.textMuted),
      labelLarge: AppTextStyles.buttonMedium(color: AppColors.primary),
    ),
    datePickerTheme: DatePickerThemeData(
      backgroundColor: AppColors.surfaceCard,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shadowColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.sheetTopRadius),
      ),
      headerBackgroundColor: AppColors.primary,
      headerForegroundColor: AppColors.onPrimary,
      headerHeadlineStyle: AppTextStyles.titleMedium(color: AppColors.onPrimary),
      headerHelpStyle: AppTextStyles.caption(color: AppColors.onPrimary),
      weekdayStyle: AppTextStyles.caption(color: AppColors.textMuted),
      dayStyle: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
      yearStyle: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
      rangePickerBackgroundColor: AppColors.surfaceCard,
      rangePickerHeaderBackgroundColor: AppColors.primary,
      rangePickerHeaderForegroundColor: AppColors.onPrimary,
      rangePickerHeaderHeadlineStyle: AppTextStyles.titleMedium(
        color: AppColors.onPrimary,
      ),
      rangePickerHeaderHelpStyle: AppTextStyles.caption(
        color: AppColors.onPrimary.withValues(alpha: 0.85),
      ),
      rangePickerShape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.sheetTopRadius),
      ),
      rangePickerElevation: 0,
      rangePickerShadowColor: Colors.transparent,
      rangePickerSurfaceTintColor: Colors.transparent,
      rangeSelectionBackgroundColor: AppColors.brandLight,
      dayForegroundColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return AppColors.onPrimary;
        }
        if (states.contains(WidgetState.disabled)) {
          return AppColors.textDisabled;
        }
        return AppColors.textPrimary;
      }),
      dayBackgroundColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return AppColors.primary;
        }
        return Colors.transparent;
      }),
      todayForegroundColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return AppColors.onPrimary;
        }
        return AppColors.primary;
      }),
      todayBackgroundColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return AppColors.primary;
        }
        return AppColors.brandLight;
      }),
      todayBorder: const BorderSide(color: AppColors.primary),
      cancelButtonStyle: TextButton.styleFrom(
        foregroundColor: AppColors.textSecondary,
        textStyle: AppTextStyles.buttonMedium(color: AppColors.textSecondary),
      ),
      confirmButtonStyle: TextButton.styleFrom(
        foregroundColor: AppColors.primary,
        textStyle: AppTextStyles.buttonMedium(color: AppColors.primary),
      ),
    ),
  );
}
