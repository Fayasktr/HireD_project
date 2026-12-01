import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/widgets/home_load_error_view.dart';
import 'package:driver_app/main_shell_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('profile tab index is last tab in both shells', () {
    expect(MainShellScreen.profileTabIndex(isActiveDriver: false), 1);
    expect(MainShellScreen.profileTabIndex(isActiveDriver: true), 4);
  });

  testWidgets(
      'HomeLoadErrorView dispatches OpenProfileTabNotification by default',
      (tester) async {
    var opened = false;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: NotificationListener<OpenProfileTabNotification>(
          onNotification: (_) {
            opened = true;
            return true;
          },
          child: Scaffold(
            body: HomeLoadErrorView(
              message: 'Session missing. Please sign in again',
              onRetry: () {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text(HomeStrings.goToProfile));
    await tester.pump();
    expect(opened, isTrue);
  });
}
