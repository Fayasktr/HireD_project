import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../trips/fakes.dart';

void main() {
  Future<void> pumpScreen(
    WidgetTester tester, {
    List<LoggedExpense> initialExpenses = const [],
    bool initialHadNoExpenses = false,
  }) async {
    tester.view.physicalSize = const Size(400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: LogExpensesScreen(
          trip: sampleTrip(status: TripStatus.ongoing),
          initialExpenses: initialExpenses,
          initialHadNoExpenses: initialHadNoExpenses,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('shows no-expenses checkbox when nothing is logged',
      (tester) async {
    await pumpScreen(tester);
    expect(find.text(ExpensesStrings.noExpensesCheckbox), findsOneWidget);
  });

  testWidgets('hides no-expenses checkbox when expenses were already added',
      (tester) async {
    await pumpScreen(
      tester,
      initialExpenses: const [
        LoggedExpense(id: 'srv-1', type: 'Toll', amount: 120),
      ],
    );
    expect(find.text(ExpensesStrings.noExpensesCheckbox), findsNothing);
    expect(find.text('Total ₹120'), findsOneWidget);
  });

  testWidgets('adding an expense hides the checkbox; deleting restores it',
      (tester) async {
    await pumpScreen(tester);
    expect(find.text(ExpensesStrings.noExpensesCheckbox), findsOneWidget);

    await tester.enterText(find.byType(AppTextField).first, '250');
    await tester.pump();
    final addButton = find.text(ExpensesStrings.addExpense);
    await tester.ensureVisible(addButton);
    await tester.tap(addButton);
    await tester.pumpAndSettle();
    expect(find.text(ExpensesStrings.noExpensesCheckbox), findsNothing);

    await tester.tap(find.byIcon(Icons.delete_outline_rounded));
    await tester.pumpAndSettle();
    expect(find.text(ExpensesStrings.noExpensesCheckbox), findsOneWidget);
  });
}
