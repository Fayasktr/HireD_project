import 'package:driver_app/config/theme/app_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('app theme MaterialApp smoke', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const Scaffold(body: Center(child: Text('HireD'))),
      ),
    );

    expect(find.byType(MaterialApp), findsOneWidget);
    expect(find.text('HireD'), findsOneWidget);
  });
}
