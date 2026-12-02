import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Pill switch with Online / Offline label drawn inside the track.
class OnlineStatusSwitch extends StatefulWidget {
  const OnlineStatusSwitch({
    super.key,
    required this.isOnline,
    required this.onChanged,
    this.enabled = true,
  });

  final bool isOnline;
  final ValueChanged<bool>? onChanged;
  final bool enabled;

  @override
  State<OnlineStatusSwitch> createState() => _OnlineStatusSwitchState();
}

class _OnlineStatusSwitchState extends State<OnlineStatusSwitch>
    with SingleTickerProviderStateMixin {
  static const double _width = 94;
  static const double _height = 30;
  static const double _thumb = 22;
  static const double _pad = 3;
  /// Space between the label and the outer edge of the track.
  static const double _labelEdgePad = 10;

  late final AnimationController _pulse;
  late final Animation<double> _scale;
  bool? _lastOnline;

  @override
  void initState() {
    super.initState();
    _lastOnline = widget.isOnline;
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 280),
    );
    _scale = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 1, end: 1.08), weight: 40),
      TweenSequenceItem(tween: Tween(begin: 1.08, end: 1), weight: 60),
    ]).animate(CurvedAnimation(parent: _pulse, curve: Curves.easeOutCubic));
  }

  @override
  void didUpdateWidget(covariant OnlineStatusSwitch oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isOnline != widget.isOnline &&
        _lastOnline != widget.isOnline) {
      _lastOnline = widget.isOnline;
      _playFeedback();
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  void _playFeedback() {
    HapticFeedback.selectionClick();
    _pulse.forward(from: 0);
  }

  void _onTap() {
    final onChanged = widget.onChanged;
    if (!widget.enabled || onChanged == null) return;
    onChanged(!widget.isOnline);
  }

  @override
  Widget build(BuildContext context) {
    final interactive = widget.enabled && widget.onChanged != null;
    final isOnline = widget.isOnline;
    // Online = brand primary; Offline = neutral gray (not warning orange).
    final trackColor =
        isOnline ? AppColors.primary : AppColors.buttonDisabledText;
    final borderColor =
        isOnline ? AppColors.primaryDark : AppColors.borderStrong;
    final label = isOnline ? TripsStrings.online : TripsStrings.offline;

    return Semantics(
      toggled: isOnline,
      enabled: interactive,
      label: label,
      child: GestureDetector(
        onTap: interactive ? _onTap : null,
        child: AnimatedOpacity(
          duration: const Duration(milliseconds: 150),
          opacity: interactive ? 1 : 0.55,
          child: ScaleTransition(
            scale: _scale,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeInOut,
              width: _width,
              height: _height,
              padding: const EdgeInsets.all(_pad),
              decoration: BoxDecoration(
                color: trackColor,
                borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                border: Border.all(color: borderColor),
                boxShadow: [
                  BoxShadow(
                    color: trackColor.withValues(alpha: isOnline ? 0.28 : 0.18),
                    blurRadius: isOnline ? 8 : 4,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  AnimatedAlign(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeInOut,
                    alignment:
                        isOnline ? Alignment.centerLeft : Alignment.centerRight,
                    child: Padding(
                      padding: EdgeInsets.only(
                        left: isOnline ? _labelEdgePad : AppDimensions.space4,
                        right: isOnline ? AppDimensions.space4 : _labelEdgePad,
                      ),
                      child: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 180),
                        switchInCurve: Curves.easeOut,
                        switchOutCurve: Curves.easeIn,
                        transitionBuilder: (child, animation) {
                          return FadeTransition(
                            opacity: animation,
                            child: SlideTransition(
                              position: Tween<Offset>(
                                begin: Offset(isOnline ? -0.15 : 0.15, 0),
                                end: Offset.zero,
                              ).animate(animation),
                              child: child,
                            ),
                          );
                        },
                        child: Text(
                          label,
                          key: ValueKey(label),
                          style: AppTextStyles.caption(
                            color: AppColors.onPrimary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                  ),
                  AnimatedAlign(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeInOut,
                    alignment:
                        isOnline ? Alignment.centerRight : Alignment.centerLeft,
                    child: Container(
                      width: _thumb,
                      height: _thumb,
                      decoration: BoxDecoration(
                        color: AppColors.onPrimary,
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color:
                                AppColors.textPrimary.withValues(alpha: 0.12),
                            blurRadius: 4,
                            offset: const Offset(0, 1),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
