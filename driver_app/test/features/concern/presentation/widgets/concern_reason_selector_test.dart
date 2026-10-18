import 'package:driver_app/features/concern/presentation/widgets/concern_reason_selector.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('should notify when a reason chip is selected', (tester) async {
    String? selected;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ConcernReasonSelector<String>(
            options: const ['VEHICLE_ISSUE', 'OTHER'],
            selected: selected,
            labelOf: (value) => value,
            iconOf: (_) => Icons.directions_car_outlined,
            onSelected: (value) => selected = value,
          ),
        ),
      ),
    );

    await tester.tap(find.text('VEHICLE_ISSUE'));
    await tester.pump();

    expect(selected, 'VEHICLE_ISSUE');
  });
}
