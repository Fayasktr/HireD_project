import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  testWidgets('shows trip type summary for B2C round trip', (tester) async {
    final trip = sampleTrip().copyWith(
      entityType: TripEntityType.b2c,
      category: TripCategory.delivery,
      b2cType: TripB2cType.roundTrip,
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Scaffold(body: TripInfoSection(trip: trip)),
      ),
    );

    expect(find.text(TripsStrings.tripTypeLabel), findsOneWidget);
    expect(find.text('B2C · Delivery · Round trip'), findsOneWidget);
  });

  testWidgets('shows trip type summary for B2B vehicle change', (tester) async {
    final trip = sampleTrip().copyWith(
      entityType: TripEntityType.b2b,
      category: TripCategory.vehicleChange,
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Scaffold(body: TripInfoSection(trip: trip)),
      ),
    );

    expect(find.text('B2B · Vehicle change'), findsOneWidget);
  });
}
