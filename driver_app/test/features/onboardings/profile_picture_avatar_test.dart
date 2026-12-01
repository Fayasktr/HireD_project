import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/profile_picture_avatar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('ProfilePictureAvatar.initialFor', () {
    test('returns first letter uppercased for a normal name', () {
      expect(ProfilePictureAvatar.initialFor('bharath'), 'B');
      expect(ProfilePictureAvatar.initialFor('  Anya  '), 'A');
    });

    test('returns default initial when name is null or blank', () {
      expect(
        ProfilePictureAvatar.initialFor(null),
        OnboardingStrings.profilePictureDefaultInitial,
      );
      expect(
        ProfilePictureAvatar.initialFor(''),
        OnboardingStrings.profilePictureDefaultInitial,
      );
      expect(
        ProfilePictureAvatar.initialFor('   '),
        OnboardingStrings.profilePictureDefaultInitial,
      );
    });
  });

  group('ProfilePictureAvatar widget', () {
    testWidgets('shows driver initial when no image is selected', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: ProfilePictureAvatar(driverName: 'Kiran'),
          ),
        ),
      );

      expect(find.text('K'), findsOneWidget);
      expect(find.byType(Image), findsNothing);
    });

    testWidgets('invokes onTap when the avatar is pressed', (tester) async {
      var taps = 0;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ProfilePictureAvatar(
              driverName: 'Kiran',
              onTap: () => taps++,
            ),
          ),
        ),
      );

      await tester.tap(find.byType(ProfilePictureAvatar));
      expect(taps, 1);
    });
  });
}
