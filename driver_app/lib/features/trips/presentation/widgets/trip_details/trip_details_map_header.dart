import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_circle_button.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_map_preview.dart';
import 'package:flutter/material.dart';

/// Collapsing map header for trip details.
///
/// Expanded: full-bleed map with floating back / help buttons and a rounded
/// sheet edge. Collapsed: map fades into a clean app bar showing the trip code.
class TripDetailsMapHeader extends StatelessWidget {
  const TripDetailsMapHeader({
    super.key,
    required this.trip,
    required this.onBack,
    required this.onHelp,
    required this.onOpenInMaps,
  });

  final Trip trip;
  final VoidCallback onBack;
  final VoidCallback onHelp;
  final VoidCallback onOpenInMaps;

  static const double _expandedHeight = 300;
  static const double _sheetOverlap = 28;

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.paddingOf(context).top;
    final minExtent = kToolbarHeight + topPadding;

    return SliverAppBar(
      pinned: true,
      automaticallyImplyLeading: false,
      expandedHeight: _expandedHeight,
      backgroundColor: AppColors.surfaceCard,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      leadingWidth: 64,
      leading: Padding(
        padding: const EdgeInsets.only(left: AppDimensions.space16),
        child: Center(
          child: TripCircleButton(
            icon: Icons.arrow_back_ios_new_rounded,
            tooltip: TripsStrings.back,
            size: 40,
            onPressed: onBack,
          ),
        ),
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.space16),
          child: Center(
            child: TripCircleButton(
              icon: Icons.help_outline_rounded,
              tooltip: TripsStrings.callContact,
              size: 40,
              onPressed: onHelp,
            ),
          ),
        ),
      ],
      flexibleSpace: LayoutBuilder(
        builder: (context, constraints) {
          final range = _expandedHeight + topPadding - minExtent;
          final expandedT =
              ((constraints.maxHeight - minExtent) / range).clamp(0.0, 1.0);
          final collapseT = 1 - expandedT;
          final titleOpacity = ((collapseT - 0.75) / 0.25).clamp(0.0, 1.0);
          final mapOpacity = (1 - (collapseT - 0.55) / 0.35).clamp(0.0, 1.0);

          return Stack(
            fit: StackFit.expand,
            children: [
              if (mapOpacity > 0.02)
                (mapOpacity >= 0.98)
                    ? TripMapPreview(
                        pickup: trip.pickup,
                        drop: trip.destination,
                        onOpenInMaps: onOpenInMaps,
                        height: double.infinity,
                        bottomInset: _sheetOverlap,
                      )
                    : Opacity(
                        opacity: mapOpacity,
                        child: TripMapPreview(
                          pickup: trip.pickup,
                          drop: trip.destination,
                          onOpenInMaps: onOpenInMaps,
                          height: double.infinity,
                          bottomInset: _sheetOverlap,
                        ),
                      ),
              // Soft scrim so the floating buttons stay legible on any tiles.
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: minExtent + 16,
                child: IgnorePointer(
                  child: Opacity(
                    opacity: mapOpacity,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            AppColors.textPrimary.withValues(alpha: 0.25),
                            AppColors.textPrimary.withValues(alpha: 0),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(
                top: topPadding,
                left: 72,
                right: 72,
                height: kToolbarHeight,
                child: IgnorePointer(
                  child: Opacity(
                    opacity: titleOpacity,
                    child: Center(
                      child: Text(
                        TripsStrings.tripCodeLabel(trip.code),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.titleMedium(),
                      ),
                    ),
                  ),
                ),
              ),
              // Rounded sheet edge that the content scrolls up from.
              Positioned(
                left: 0,
                right: 0,
                bottom: -1,
                child: Opacity(
                  opacity: mapOpacity,
                  child: Container(
                    height: _sheetOverlap,
                    decoration: const BoxDecoration(
                      color: AppColors.scaffoldBackground,
                      borderRadius: BorderRadius.vertical(
                        top: Radius.circular(AppDimensions.sheetTopRadius),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
