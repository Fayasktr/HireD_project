import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

/// Fake progress screen while Phase 1 “starts” the trip.
class StartingTripScreen extends StatefulWidget {
  const StartingTripScreen({super.key});

  @override
  State<StartingTripScreen> createState() => _StartingTripScreenState();
}

class _StartingTripScreenState extends State<StartingTripScreen> {
  int _activeStep = 1;

  @override
  void initState() {
    super.initState();
    _runFakeProgress();
  }

  Future<void> _runFakeProgress() async {
    await Future<void>.delayed(const Duration(milliseconds: 700));
    if (!mounted) return;
    setState(() => _activeStep = 2);
    await Future<void>.delayed(const Duration(milliseconds: 700));
    if (!mounted) return;
    setState(() => _activeStep = 3);
    await Future<void>.delayed(const Duration(milliseconds: 500));
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.screenPaddingH,
          ),
          child: Column(
            children: [
              const SizedBox(height: AppDimensions.space24),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: AppDimensions.space6,
                ),
                decoration: BoxDecoration(
                  color: AppColors.brandLight,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.circle, size: 8, color: AppColors.primary),
                    const SizedBox(width: AppDimensions.space6),
                    Text(
                      'HireD Dispatch',
                      style: AppTextStyles.caption(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              const SizedBox(
                width: 72,
                height: 72,
                child: CircularProgressIndicator(
                  strokeWidth: 3,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: AppDimensions.space24),
              Text(
                TripsStrings.startingTripTitle,
                style: AppTextStyles.titleLarge(),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppDimensions.space6),
              Text(
                TripsStrings.startingTripSubtitle,
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppDimensions.space24),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppDimensions.space16),
                decoration: BoxDecoration(
                  color: AppColors.surfaceCard,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                  border: Border.all(color: AppColors.borderSubtle),
                ),
                child: Column(
                  children: [
                    _ProgressRow(
                      label: TripsStrings.selfieUploaded,
                      state: _activeStep > 0
                          ? _RowState.done
                          : _RowState.pending,
                    ),
                    const Divider(height: AppDimensions.space24),
                    _ProgressRow(
                      label: TripsStrings.checkingLocation,
                      state: _activeStep == 1
                          ? _RowState.active
                          : _activeStep > 1
                              ? _RowState.done
                              : _RowState.pending,
                    ),
                    const Divider(height: AppDimensions.space24),
                    _ProgressRow(
                      label: TripsStrings.startingTripStep,
                      state: _activeStep >= 3
                          ? _RowState.done
                          : _activeStep == 2
                              ? _RowState.active
                              : _RowState.pending,
                    ),
                  ],
                ),
              ),
              const Spacer(),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.lock_outline_rounded,
                    size: 14,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(width: AppDimensions.space6),
                  Text(
                    'Secured by HireD Dispatch Protocol',
                    style: AppTextStyles.caption(color: AppColors.textMuted),
                  ),
                ],
              ),
              const SizedBox(height: AppDimensions.space24),
            ],
          ),
        ),
      ),
    );
  }
}

enum _RowState { pending, active, done }

class _ProgressRow extends StatelessWidget {
  const _ProgressRow({required this.label, required this.state});

  final String label;
  final _RowState state;

  @override
  Widget build(BuildContext context) {
    final (trailing, color, icon) = switch (state) {
      _RowState.done => (
          TripsStrings.done,
          AppColors.success,
          Icons.check_circle,
        ),
      _RowState.active => (
          TripsStrings.inProgress,
          AppColors.primary,
          null,
        ),
      _RowState.pending => (
          TripsStrings.pending,
          AppColors.textMuted,
          Icons.circle_outlined,
        ),
    };

    return Row(
      children: [
        if (icon != null)
          Icon(icon, color: color, size: 22)
        else
          const SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: AppColors.primary,
            ),
          ),
        const SizedBox(width: AppDimensions.space12),
        Expanded(
          child: Text(
            label,
            style: AppTextStyles.bodyMedium(
              color: state == _RowState.pending
                  ? AppColors.textMuted
                  : AppColors.textPrimary,
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
        Text(
          trailing,
          style: AppTextStyles.bodySmall(
            color: color,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
