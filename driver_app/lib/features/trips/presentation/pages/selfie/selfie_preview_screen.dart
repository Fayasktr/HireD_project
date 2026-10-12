import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/selfie/selfie_checklist.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

/// Preview of the captured selfie before starting the trip.
class SelfiePreviewScreen extends StatelessWidget {
  const SelfiePreviewScreen({super.key, required this.imageFile});

  final File imageFile;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        backgroundColor: AppColors.scaffoldBackground,
        leading: IconButton(
          onPressed: () => Navigator.pop(context, false),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: AppDimensions.iconSm,
          ),
        ),
        title: Text(
          TripsStrings.selfieTitle,
          style: AppTextStyles.titleMedium(),
        ),
        centerTitle: true,
      ),
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.screenPaddingH,
              ),
              child: Column(
                children: [
                  const SizedBox(height: AppDimensions.space8),
                  AspectRatio(
                    aspectRatio: 3 / 4,
                    child: ClipRRect(
                      borderRadius:
                          BorderRadius.circular(AppDimensions.radiusXl),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          Image.file(imageFile, fit: BoxFit.cover),
                          Positioned(
                            right: AppDimensions.space12,
                            bottom: AppDimensions.space12,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.space8,
                                vertical: AppDimensions.space4,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.snackbarBackground,
                                borderRadius: BorderRadius.circular(
                                  AppDimensions.radiusMd,
                                ),
                              ),
                              child: Text(
                                'TODAY • 10:34 AM', // PHASE1-DUMMY
                                style: AppTextStyles.caption(
                                  color: AppColors.snackbarText,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space20),
                  const SelfieChecklist(),
                  const SizedBox(height: AppDimensions.space12),
                  Text(
                    TripsStrings.selfieDisclaimer,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.caption(color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
          ),
          PrimaryBottomBar(
            label: TripsStrings.useThisPhoto,
            onPressed: () => Navigator.pop(context, true),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              0,
              AppDimensions.screenPaddingH,
              AppDimensions.space12,
            ),
            child: SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => Navigator.pop(context, false),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                child: Text(
                  TripsStrings.retake,
                  style: AppTextStyles.buttonMedium(
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
