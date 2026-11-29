import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:flutter/material.dart';

/// Availability card surface — delegates to [AppSurfaceCard].
class AvailabilitySurfaceCard extends StatelessWidget {
  const AvailabilitySurfaceCard({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(padding: EdgeInsets.zero, child: child);
  }
}
