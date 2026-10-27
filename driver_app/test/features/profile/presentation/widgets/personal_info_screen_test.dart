import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/personal_info_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late PersonalInfoController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = PersonalInfoController(GetDriverPersonalInfo(repository));
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(
    WidgetTester tester, {
    String? profileImageUrl,
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        home: PersonalInfoScreen(
          controller: controller,
          profileImageUrl: profileImageUrl,
        ),
      ),
    );
  }

  group('PersonalInfoScreen', () {
    testWidgets('should show loading label while personal info is loading',
        (tester) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });

      await pumpScreen(tester);
      await tester.pump();

      expect(find.text(ProfileStrings.loadingLabel), findsOneWidget);
      expect(find.text(ProfileStrings.personalInfoTitle), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
    });

    testWidgets('should show personal fields when load succeeds',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text('Anjali Nair'), findsOneWidget);
      expect(find.text('AN'), findsOneWidget);
      expect(find.text('DRV-1001'), findsOneWidget);
      expect(find.text(ProfileStrings.statusActive), findsOneWidget);
      expect(find.text('anjali@example.com'), findsOneWidget);
      expect(find.text('+919876543210'), findsOneWidget);
      expect(find.text(ProfileStrings.personalInfoAccountDetails), findsOneWidget);
      expect(find.text(ProfileStrings.labelEmail), findsOneWidget);
      expect(find.text(ProfileStrings.labelPhone), findsOneWidget);
      expect(find.text(ProfileStrings.labelMemberSince), findsOneWidget);
      expect(find.text(ProfileStrings.editProfilePhoto), findsNothing);
    });

    testWidgets('should show Not provided when email is null', (tester) async {
      repository.personalInfoResult = Right(samplePersonalInfo(email: null));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.notProvided), findsWidgets);
      expect(find.text('anjali@example.com'), findsNothing);
    });

    testWidgets('should show no-internet state with retry when offline',
        (tester) async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(ProfileStrings.errorNoInternetBody), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show error state with retry when server fails',
        (tester) async {
      repository.personalInfoResult = const Left(ServerFailure('boom'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show unauthorized state when session is expired',
        (tester) async {
      repository.personalInfoResult = const Left(UnauthorizedFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.unauthorizedTitle), findsOneWidget);
      expect(find.text(ProfileStrings.unauthorizedBody), findsOneWidget);
    });

    testWidgets('should show not-found state when driver is missing',
        (tester) async {
      repository.personalInfoResult = const Left(NotFoundFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.notFoundTitle), findsOneWidget);
      expect(find.text(ProfileStrings.notFoundBody), findsOneWidget);
    });

    testWidgets('should load again when retry is tapped after network failure',
        (tester) async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      repository.personalInfoResult = Right(samplePersonalInfo());
      await tester.tap(find.text(ProfileStrings.retry));
      await tester.pumpAndSettle();

      expect(repository.personalInfoCalls, 2);
      expect(find.text('Anjali Nair'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh when loaded', (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });
}
