import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../config/theme/app_colors.dart';
import '../../../../core/utils/validator.dart';

/// Mobile number input with fixed +91 prefix for Indian numbers.
class MobileNumberField extends StatelessWidget {
  const MobileNumberField({
    super.key,
    required this.controller,
    this.validator,
  });

  final TextEditingController controller;

  /// When set, replaces the default phone validator (e.g. API field errors).
  final FormFieldValidator<String>? validator;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return TextFormField(
      controller: controller,
      keyboardType: TextInputType.phone,
      textInputAction: TextInputAction.next,
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(10),
        const _MobileNumberFormatter(),
      ],
      validator: validator ?? Validator.validatePhone,
      style: textTheme.bodyLarge?.copyWith(letterSpacing: 0.375),
      decoration: InputDecoration(
        hintText: '98765 43210',
        hintStyle: textTheme.bodyLarge?.copyWith(
          letterSpacing: 0.375,
          color: AppColors.textPlaceholder,
        ),
        prefixIcon: SizedBox(
          width: AppDimensions.mobilePrefixWidth + 1,
          height: AppDimensions.inputHeight,
          child: Row(
            children: [
              Expanded(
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
                child: SizedBox(width: 1, height: AppDimensions.inputHeight),
              ),
            ],
          ),
        ),
        prefixIconConstraints: const BoxConstraints(
          minWidth: AppDimensions.mobilePrefixWidth + 1,
          maxWidth: AppDimensions.mobilePrefixWidth + 1,
          minHeight: AppDimensions.inputHeight,
          maxHeight: AppDimensions.inputHeight,
        ),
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

  static const double _width = 20;
  static const double _height = 14;
  static const double _stripeHeight = _height / 3;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
      child: SizedBox(
        width: _width,
        height: _height,
        child: Column(
          children: [
            Container(
              height: _stripeHeight,
              width: _width,
              color: AppColors.indiaFlagSaffron,
            ),
            Container(
              height: _stripeHeight,
              width: _width,
              color: AppColors.indiaFlagWhite,
              alignment: Alignment.center,
              child: Container(
                width: 4,
                height: 4,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: AppColors.indiaFlagNavy,
                    width: 0.8,
                  ),
                ),
              ),
            ),
            Container(
              height: _stripeHeight,
              width: _width,
              color: AppColors.indiaFlagGreen,
            ),
          ],
        ),
      ),
    );
  }
}
