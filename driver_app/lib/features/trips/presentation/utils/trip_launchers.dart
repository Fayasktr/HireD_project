import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

/// Opens Google Maps directions or shows a snackbar on failure.
Future<void> openTripInGoogleMaps(
  BuildContext context, {
  required TripLatLng origin,
  required TripLatLng destination,
}) async {
  final uri = Uri.parse(
    'https://www.google.com/maps/dir/?api=1'
    '&origin=${origin.latitude},${origin.longitude}'
    '&destination=${destination.latitude},${destination.longitude}',
  );
  try {
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && context.mounted) {
      AppSnackBar.error(context, TripsStrings.mapsLaunchFailed);
    }
  } catch (_) {
    if (context.mounted) {
      AppSnackBar.error(context, TripsStrings.mapsLaunchFailed);
    }
  }
}

/// Opens the dialer for [phone] or shows a snackbar on failure.
Future<void> callTripContact(BuildContext context, String phone) async {
  final uri = Uri(scheme: 'tel', path: phone);
  try {
    final launched = await launchUrl(uri);
    if (!launched && context.mounted) {
      AppSnackBar.error(context, TripsStrings.dialFailed);
    }
  } catch (_) {
    if (context.mounted) {
      AppSnackBar.error(context, TripsStrings.dialFailed);
    }
  }
}
