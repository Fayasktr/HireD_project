import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:material_ui/material_ui.dart';

/// Fake progress screen while Phase 1 “starts” the trip.
///
/// Uses the same [TripProcessingPanel] as the close-selfie upload so both ends
/// of a trip show one consistent “working” experience.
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
    TripMotion.tap();
    await Future<void>.delayed(const Duration(milliseconds: 700));
    if (!mounted) return;
    setState(() => _activeStep = 3);
    TripMotion.tap();
    await Future<void>.delayed(const Duration(milliseconds: 500));
    if (mounted) Navigator.pop(context);
  }

  List<TripProcessStep> get _steps => [
    TripProcessStep(
      TripsStrings.selfieUploaded,
      _activeStep > 0 ? TripStepState.done : TripStepState.pending,
    ),
    TripProcessStep(
      TripsStrings.checkingLocation,
      _activeStep == 1
          ? TripStepState.active
          : _activeStep > 1
          ? TripStepState.done
          : TripStepState.pending,
    ),
    TripProcessStep(
      TripsStrings.startingTripStep,
      _activeStep >= 3
          ? TripStepState.done
          : _activeStep == 2
          ? TripStepState.active
          : TripStepState.pending,
    ),
  ];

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
              const TripPill(
                label: 'HireD Dispatch',
                tone: TripPillTone.brand,
                showDot: true,
              ),
              const Spacer(),
              TripProcessingPanel(
                title: TripsStrings.startingTripTitle,
                subtitle: TripsStrings.startingTripSubtitle,
                steps: _steps,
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
