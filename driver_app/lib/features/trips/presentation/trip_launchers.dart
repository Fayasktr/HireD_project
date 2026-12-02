import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/shared/utils/tel_uri.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

/// Opens Google Maps directions (with a geo: fallback) or shows a snackbar.
Future<void> openTripInGoogleMaps(
  BuildContext context, {
  required TripLocation origin,
  required TripLocation destination,
}) async {
  final originCoord = '${origin.latitude},${origin.longitude}';
  final destCoord = '${destination.latitude},${destination.longitude}';
  final candidates = <Uri>[
    Uri.parse(
      'https://www.google.com/maps/dir/?api=1'
      '&origin=$originCoord'
      '&destination=$destCoord',
    ),
    Uri.parse('geo:$destCoord?q=$destCoord'),
  ];

  for (final uri in candidates) {
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (launched) return;
    } catch (_) {
      // Try the next candidate.
    }
  }

  if (context.mounted) {
    AppSnackBar.error(context, TripsStrings.mapsLaunchFailed);
  }
}

/// Opens the dialer for [phone] or shows a snackbar on failure.
Future<void> callTripContact(BuildContext context, String phone) async {
  final uri = telUri(phone);
  if (uri == null) {
    if (context.mounted) {
      AppSnackBar.error(context, TripsStrings.dialFailed);
    }
    return;
  }

  try {
    final launched = await launchUrl(
      uri,
      mode: LaunchMode.externalApplication,
    );
    if (!launched && context.mounted) {
      AppSnackBar.error(context, TripsStrings.dialFailed);
    }
  } catch (_) {
    if (context.mounted) {
      AppSnackBar.error(context, TripsStrings.dialFailed);
    }
  }
}
