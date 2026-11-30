import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/widgets/app_filter_chip.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/core/widgets/app_state_switcher.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/core/widgets/skeleton/skeleton.dart';
import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _pump(WidgetTester tester, Widget child) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(body: child),
    ),
  );
  await tester.pump();
}

void main() {
  group('StateMessageView', () {
    testWidgets('should render title, body and fire the primary action',
        (tester) async {
      var retried = 0;
      await _pump(
        tester,
        StateMessageView(
          icon: Icons.wifi_off_rounded,
          title: 'No internet',
          body: 'Check your connection',
          actionLabel: 'Try again',
          onAction: () => retried++,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('No internet'), findsOneWidget);
      expect(find.text('Check your connection'), findsOneWidget);

      await tester.tap(find.text('Try again'));
      await tester.pump();
      expect(retried, 1);
    });

    testWidgets('should hide actions when none are provided', (tester) async {
      await _pump(
        tester,
        const StateMessageView(icon: Icons.inbox, title: 'Nothing here'),
      );
      await tester.pumpAndSettle();

      expect(find.byType(FilledButton), findsNothing);
      expect(find.byType(TextButton), findsNothing);
    });

    testWidgets('should fire the secondary action', (tester) async {
      var cleared = false;
      await _pump(
        tester,
        StateMessageView(
          icon: Icons.inbox,
          title: 'Empty',
          secondaryLabel: 'Clear filters',
          onSecondary: () => cleared = true,
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Clear filters'));
      await tester.pump();
      expect(cleared, isTrue);
    });
  });

  group('AppFilterChip', () {
    testWidgets('should call onTap and show a count when provided',
        (tester) async {
      var taps = 0;
      await _pump(
        tester,
        Center(
          child: AppFilterChip(
            label: 'Today',
            selected: false,
            count: 3,
            onTap: () => taps++,
          ),
        ),
      );

      expect(find.text('Today'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);

      await tester.tap(find.text('Today'));
      await tester.pump();
      expect(taps, 1);
    });

    testWidgets('should hide the count when it is zero or null',
        (tester) async {
      await _pump(
        tester,
        const Center(
          child: AppFilterChip(
            label: 'Upcoming',
            selected: true,
            count: 0,
            onTap: _noop,
          ),
        ),
      );

      expect(find.text('0'), findsNothing);
    });
  });

  group('AppInlineBanner', () {
    testWidgets('should show message and action only while visible',
        (tester) async {
      var retried = false;
      Widget banner({required bool visible}) => AppInlineBanner(
            visible: visible,
            message: 'Could not refresh',
            actionLabel: 'Retry',
            onAction: () => retried = true,
          );

      await _pump(tester, banner(visible: false));
      expect(find.text('Could not refresh'), findsNothing);

      await _pump(tester, banner(visible: true));
      await tester.pumpAndSettle();
      expect(find.text('Could not refresh'), findsOneWidget);

      await tester.tap(find.text('Retry'));
      expect(retried, isTrue);
    });
  });

  group('AppStateSwitcher', () {
    testWidgets('should swap to the new state and drop the old one',
        (tester) async {
      Widget switcher(String key) => AppStateSwitcher(
            stateKey: key,
            child: Text('state-$key'),
          );

      await _pump(tester, switcher('a'));
      expect(find.text('state-a'), findsOneWidget);

      await _pump(tester, switcher('b'));
      await tester.pumpAndSettle();

      expect(find.text('state-b'), findsOneWidget);
      expect(find.text('state-a'), findsNothing);
    });
  });

  group('AppSurfaceCard', () {
    testWidgets('should be tappable when onTap is provided', (tester) async {
      var taps = 0;
      await _pump(
        tester,
        AppSurfaceCard(onTap: () => taps++, child: const Text('Card')),
      );

      await tester.tap(find.text('Card'));
      await tester.pump();
      expect(taps, 1);
    });
  });

  testWidgets('Skeleton should render its placeholders', (tester) async {
    await _pump(
      tester,
      const Skeleton(child: SkeletonBox(width: 100, height: 12)),
    );

    expect(find.byType(SkeletonBox), findsOneWidget);
  });
}

void _noop() {}
