import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/theme/app_colors.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Mobile number input with fixed +91 prefix for Indian numbers.
class MobileNumberField extends StatelessWidget {
  const MobileNumberField({super.key, required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      height: AppDimensions.inputHeight,
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.borderDefault),
      ),
      clipBehavior: Clip.antiAlias,
      child: Row(
        children: [
          SizedBox(
            width: AppDimensions.mobilePrefixWidth,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const _IndiaFlag(),
                const SizedBox(width: AppDimensions.space6),
                Text(
                  '+91',
                  style: textTheme.bodyLarge?.copyWith(
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const ColoredBox(
            color: AppColors.borderDefault,
            child: SizedBox(width: 1, height: double.infinity),
          ),
          Expanded(
            child: TextField(
              controller: controller,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.next,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(10),
                const _MobileNumberFormatter(),
              ],
              style: textTheme.bodyLarge?.copyWith(letterSpacing: 0.375),
              decoration: InputDecoration(
                hintText: '98765 43210',
                hintStyle: textTheme.bodyLarge?.copyWith(
                  letterSpacing: 0.375,
                  color: AppColors.textPlaceholder,
                ),
                filled: false,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                errorBorder: InputBorder.none,
                focusedErrorBorder: InputBorder.none,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: 15,
                ),
                isDense: true,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Formats digits as `XXXXX XXXXX` to match the design placeholder.
class _MobileNumberFormatter extends TextInputFormatter {
  const _MobileNumberFormatter();

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final digits = newValue.text.replaceAll(RegExp(r'\D'), '');
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      if (i == 5) buffer.write(' ');
      buffer.write(digits[i]);
    }
    final formatted = buffer.toString();
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}

class _IndiaFlag extends StatelessWidget {
  const _IndiaFlag();

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
      child: SizedBox(
        width: AppDimensions.iconSm,
        height: 14,
        child: const Column(
          children: [
            Expanded(child: ColoredBox(color: AppColors.indiaFlagSaffron)),
            Expanded(
              child: ColoredBox(
                color: AppColors.indiaFlagWhite,
                child: Center(
                  child: SizedBox(
                    width: 4,
                    height: 4,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.fromBorderSide(
                          BorderSide(
                            color: AppColors.indiaFlagNavy,
                            width: 0.8,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Expanded(child: ColoredBox(color: AppColors.indiaFlagGreen)),
          ],
        ),
      ),
    );
  }
}
