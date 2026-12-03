import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/availability/presentation/pages/availability_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late AvailabilityController controller;

  setUp(() {
    repository = FakeAvailabilityRepository();
    controller = AvailabilityController(
      getAvailability: GetAvailabilityUseCase(repository),
      confirmAvailability: ConfirmAvailabilityUseCase(repository),
      submitLeaveRequest: SubmitLeaveRequestUseCase(repository),
      now: () => kToday,
    );
  });

  tearDown(() {
    controller.dispose();
  });

  Future<void> pumpScreen(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: AvailabilityScreen(controller: controller),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('should render read-only calendar without save footer',
      (tester) async {
    await pumpScreen(tester);

    expect(find.text(AvailabilityStrings.title), findsOneWidget);
    expect(find.text('Save changes'), findsNothing);
    expect(find.text('Discard'), findsNothing);
    expect(find.text('Selected'), findsNothing);
    expect(find.textContaining('read-only'), findsOneWidget);
    expect(find.text(AvailabilityStrings.unavailable), findsOneWidget);
    expect(find.text(AvailabilityStrings.leavePending), findsOneWidget);
    expect(find.text(AvailabilityStrings.leaveRejected), findsOneWidget);
    expect(find.text(AvailabilityStrings.tripAssigned), findsOneWidget);
  });

  testWidgets('should show tomorrow CTA when status is NOT_MARKED',
      (tester) async {
    await pumpScreen(tester);

    expect(find.text(AvailabilityStrings.tomorrowCtaTitle(false)), findsOneWidget);
    expect(find.text(AvailabilityStrings.promptYes), findsOneWidget);
    expect(find.text(AvailabilityStrings.promptNo), findsOneWidget);
  });

  testWidgets('should hide action CTA when tomorrow is already YES',
      (tester) async {
    repository.getResult = Right(
      sampleSnapshot(tomorrowStatus: TomorrowAvailabilityStatus.yes),
    );

    await pumpScreen(tester);

    expect(find.text(AvailabilityStrings.promptYes), findsNothing);
    expect(find.text(AvailabilityStrings.tomorrowStatusYes(false)), findsOneWidget);
  });
}
