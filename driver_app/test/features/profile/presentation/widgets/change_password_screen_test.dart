import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/change_driver_password.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/pages/change_password_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late ChangeDriverPassword changePassword;

  setUp(() {
    repository = FakeDriverProfileRepository();
    changePassword = ChangeDriverPassword(repository);
  });

  Future<void> pumpScreen(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: ChangePasswordScreen(changePassword: changePassword),
      ),
    );
  }

  Future<void> fillValidForm(WidgetTester tester) async {
    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), 'old-password');
    await tester.enterText(fields.at(1), 'new-pass-12');
    await tester.enterText(fields.at(2), 'new-pass-12');
    await tester.pump();
  }

  group('ChangePasswordScreen', () {
    testWidgets('shows wrong current password under the current field',
        (tester) async {
      repository.changePasswordResult = const Left(
        ValidationFailure('Current password is incorrect'),
      );

      await pumpScreen(tester);
      await fillValidForm(tester);
      await tester.tap(find.text(ProfileStrings.saveNewPasswordCta));
      await tester.pumpAndSettle();

      expect(find.text('Current password is incorrect'), findsOneWidget);
      expect(find.text(ProfileStrings.passwordChangeFailed), findsNothing);
    });

    testWidgets('shows network errors in a snackbar, not a field',
        (tester) async {
      repository.changePasswordResult = const Left(
        NetworkFailure('No internet connection'),
      );

      await pumpScreen(tester);
      await fillValidForm(tester);
      await tester.tap(find.text(ProfileStrings.saveNewPasswordCta));
      await tester.pumpAndSettle();

      expect(find.text('No internet connection'), findsOneWidget);
      expect(find.text(ProfileStrings.currentPasswordIncorrect), findsNothing);
    });
  });
}
