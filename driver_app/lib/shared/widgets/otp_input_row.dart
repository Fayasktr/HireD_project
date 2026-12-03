import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Six OTP digit cells driven by a hidden text field (system number keyboard).
class OtpInputRow extends StatefulWidget {
  const OtpInputRow({
    super.key,
    required this.controller,
    this.focusNode,
    this.length = AppDimensions.otpLength,
    this.onChanged,
  });

  final TextEditingController controller;
  final FocusNode? focusNode;
  final int length;
  final ValueChanged<String>? onChanged;

  @override
  State<OtpInputRow> createState() => _OtpInputRowState();
}

class _OtpInputRowState extends State<OtpInputRow> {
  late final FocusNode _focusNode;
  late final bool _ownsFocusNode;

  @override
  void initState() {
    super.initState();
    _ownsFocusNode = widget.focusNode == null;
    _focusNode = widget.focusNode ?? FocusNode();
    widget.controller.addListener(_rebuild);
    _focusNode.addListener(_rebuild);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_rebuild);
    _focusNode.removeListener(_rebuild);
    if (_ownsFocusNode) _focusNode.dispose();
    super.dispose();
  }

  void _rebuild() {
    if (mounted) setState(() {});
  }

  /// Reopens the IME when focus was kept after the keyboard was dismissed.
  void _ensureKeyboard() {
    if (_focusNode.hasFocus) {
      SystemChannels.textInput.invokeMethod<void>('TextInput.show');
      return;
    }
    _focusNode.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    final value = widget.controller.text;

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: _ensureKeyboard,
      child: Stack(
        alignment: Alignment.center,
        children: [
          SizedBox(
            width: 1,
            height: 1,
            child: Opacity(
              opacity: 0,
              child: TextField(
                controller: widget.controller,
                focusNode: _focusNode,
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.done,
                autofocus: true,
                maxLength: widget.length,
                inputFormatters: [
                  FilteringTextInputFormatter.digitsOnly,
                  LengthLimitingTextInputFormatter(widget.length),
                ],
                onChanged: widget.onChanged,
                decoration: const InputDecoration(
                  border: InputBorder.none,
                  counterText: '',
                ),
              ),
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(widget.length, (index) {
              final digit = index < value.length ? value[index] : null;
              final isFocused = _focusNode.hasFocus &&
                  value.length < widget.length &&
                  index == value.length;

              return Padding(
                padding: EdgeInsets.only(
                  right: index == widget.length - 1
                      ? 0
                      : AppDimensions.otpBoxGap,
                ),
                child: _OtpBox(
                  digit: digit,
                  isFocused: isFocused,
                ),
              );
            }),
          ),
        ],
      ),
    );
  }
}

class _OtpBox extends StatelessWidget {
  const _OtpBox({
    required this.digit,
    required this.isFocused,
  });

  final String? digit;
  final bool isFocused;

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 120),
      width: AppDimensions.otpBoxWidth,
      height: AppDimensions.otpBoxHeight,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(
          color: isFocused ? AppColors.primary : AppColors.borderDefault,
          width: AppDimensions.otpBorderWidth,
        ),
        boxShadow: isFocused
            ? const [
                BoxShadow(
                  color: AppColors.otpFocusRing,
                  spreadRadius: AppDimensions.otpFocusRingWidth,
                ),
              ]
            : null,
      ),
      child: digit != null
          ? Text(
              digit!,
              style: AppTextStyles.otpDigit(color: AppColors.textPrimary),
            )
          : isFocused
              ? const _OtpCaret()
              : const SizedBox.shrink(),
    );
  }
}

class _OtpCaret extends StatefulWidget {
  const _OtpCaret();

  @override
  State<_OtpCaret> createState() => _OtpCaretState();
}

class _OtpCaretState extends State<_OtpCaret>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _controller,
      child: Container(
        width: 2,
        height: AppDimensions.iconMd,
        decoration: BoxDecoration(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(999),
        ),
      ),
    );
  }
}
