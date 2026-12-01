import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:material_ui/material_ui.dart';

/// Branded loader: a spinning ring around a softly pulsing icon.
///
/// The single "work in progress" indicator for the whole trip flow — starting a
/// trip, uploading the close selfie and loading the trips list all use it.
class TripLoader extends StatefulWidget {
  const TripLoader({
    super.key,
    this.size = 72,
    this.icon = Icons.directions_car_rounded,
  });

  final double size;
  final IconData icon;

  @override
  State<TripLoader> createState() => _TripLoaderState();
}

class _TripLoaderState extends State<TripLoader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse;

  @override
  void initState() {
    super.initState();
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = widget.size;
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: size * 0.74,
            height: size * 0.74,
            decoration: const BoxDecoration(
              color: AppColors.brandLight,
              shape: BoxShape.circle,
            ),
          ),
          ScaleTransition(
            scale: Tween<double>(begin: 0.88, end: 1.06).animate(
              CurvedAnimation(parent: _pulse, curve: Curves.easeInOut),
            ),
            child: Icon(
              widget.icon,
              size: size * 0.34,
              color: AppColors.primary,
            ),
          ),
          SizedBox.expand(
            child: CircularProgressIndicator(
              strokeWidth: size >= 64 ? 3 : 2.5,
              strokeCap: StrokeCap.round,
              color: AppColors.primary,
              backgroundColor: AppColors.brandLight,
            ),
          ),
        ],
      ),
    );
  }
}

/// Compact spinner for inline use (rows, small cards) in the same brand colour.
class TripInlineLoader extends StatelessWidget {
  const TripInlineLoader({super.key, this.size = 18});

  final double size;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: const CircularProgressIndicator(
        strokeWidth: 2,
        strokeCap: StrokeCap.round,
        color: AppColors.primary,
      ),
    );
  }
}

enum TripStepState { pending, active, done }

/// One row of a [TripProcessingPanel].
class TripProcessStep {
  const TripProcessStep(this.label, this.state);

  final String label;
  final TripStepState state;
}

/// Loader + title + subtitle + optional step checklist.
///
/// Shared by the full-screen start flow and the close-selfie dialog.
class TripProcessingPanel extends StatelessWidget {
  const TripProcessingPanel({
    super.key,
    required this.title,
    this.subtitle,
    this.steps = const [],
    this.loaderSize = 72,
  });

  final String title;
  final String? subtitle;
  final List<TripProcessStep> steps;
  final double loaderSize;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        TripLoader(size: loaderSize),
        const SizedBox(height: AppDimensions.space20),
        Text(
          title,
          textAlign: TextAlign.center,
          style: AppTextStyles.titleMedium(fontWeight: FontWeight.w700),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: AppDimensions.space6),
          Text(
            subtitle!,
            textAlign: TextAlign.center,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
        if (steps.isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space24),
          TripSurfaceCard(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space16,
              vertical: AppDimensions.space8,
            ),
            child: Column(
              children: [
                for (var i = 0; i < steps.length; i++) ...[
                  _StepTile(step: steps[i]),
                  if (i != steps.length - 1)
                    const Divider(height: 1, color: AppColors.divider),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _StepTile extends StatelessWidget {
  const _StepTile({required this.step});

  final TripProcessStep step;

  @override
  Widget build(BuildContext context) {
    final state = step.state;
    final (statusLabel, statusColor) = switch (state) {
      TripStepState.done => (TripsStrings.done, AppColors.successText),
      TripStepState.active => (TripsStrings.inProgress, AppColors.primary),
      TripStepState.pending => (TripsStrings.pending, AppColors.textMuted),
    };

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space12),
      child: Row(
        children: [
          SizedBox(
            width: 24,
            height: 24,
            child: AnimatedSwitcher(
              duration: TripMotion.base,
              switchInCurve: TripMotion.emphasized,
              transitionBuilder: (child, animation) =>
                  ScaleTransition(scale: animation, child: child),
              child: switch (state) {
                TripStepState.done => const Icon(
                  Icons.check_circle_rounded,
                  key: ValueKey('done'),
                  color: AppColors.success,
                  size: 24,
                ),
                TripStepState.active => const Center(
                  key: ValueKey('active'),
                  child: TripInlineLoader(),
                ),
                TripStepState.pending => const Icon(
                  Icons.radio_button_unchecked_rounded,
                  key: ValueKey('pending'),
                  color: AppColors.borderStrong,
                  size: 24,
                ),
              },
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: AnimatedDefaultTextStyle(
              duration: TripMotion.base,
              style: AppTextStyles.bodyMedium(
                color: state == TripStepState.pending
                    ? AppColors.textMuted
                    : AppColors.textPrimary,
                fontWeight: state == TripStepState.active
                    ? FontWeight.w600
                    : FontWeight.w500,
              ),
              child: Text(step.label),
            ),
          ),
          AnimatedDefaultTextStyle(
            duration: TripMotion.base,
            style: AppTextStyles.caption(
              color: statusColor,
              fontWeight: FontWeight.w600,
            ),
            child: Text(statusLabel),
          ),
        ],
      ),
    );
  }
}

/// Non-dismissible processing dialog (e.g. uploading the close selfie).
///
/// Fire-and-forget: dismiss with
/// `Navigator.of(context, rootNavigator: true).pop()`.
void showTripProcessingDialog(
  BuildContext context, {
  required String title,
  String? subtitle,
}) {
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    barrierColor: AppColors.modalScrim,
    builder: (_) => PopScope(
      canPop: false,
      child: Dialog(
        backgroundColor: AppColors.surfaceCard,
        insetPadding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space32,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        ),
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.space24),
          child: TripProcessingPanel(
            title: title,
            subtitle: subtitle,
            loaderSize: 64,
          ),
        ),
      ),
    ),
  );
}
