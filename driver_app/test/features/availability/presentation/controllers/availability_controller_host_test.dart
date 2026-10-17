import 'dart:async';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_footer.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_status_views.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

/// Host mirroring the screen's load/ready switch (no full-screen error).
class _AvailabilityHost extends StatelessWidget {
  const _AvailabilityHost({required this.controller});

  final AvailabilityController controller;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) {
        return Scaffold(
          body: switch (controller.status) {
            AvailabilityLoadStatus.loading => const AvailabilityLoadingView(),
            AvailabilityLoadStatus.ready => Column(
                children: [
                  Expanded(
                    child: RefreshIndicator(
                      onRefresh: controller.refresh,
                      child: ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        children: [
                          for (final date in controller.pendingDates)
                            Text(AvailabilityStrings.chipLabel(date)),
                          if (controller.pendingDates.isEmpty)
                            const SizedBox(height: 240, child: Text('empty')),
                        ],
                      ),
                    ),
                  ),
                  if (controller.hasUnsavedChanges)
                    AvailabilityFooter(
                      selectedCount: controller.pendingDates.length,
                      hasUnsavedChanges: controller.hasUnsavedChanges,
                      onDiscard: controller.discard,
                      onSave: controller.save,
                    ),
                ],
              ),
          },
        );
      },
    );
  }
}

void main() {
  late FakeAvailabilityRepository repository;
  late AvailabilityController controller;

  setUp(() {
    repository = FakeAvailabilityRepository();
    controller = AvailabilityController(
      getAvailability: GetAvailabilityUseCase(repository),
      saveAvailability: SaveAvailabilityUseCase(repository),
      now: () => kToday,
    );
  });

  tearDown(() {
    controller.dispose();
  });

  Future<void> pumpHost(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: _AvailabilityHost(controller: controller),
      ),
    );
  }

  testWidgets('should show loading then ready content after load succeeds',
      (tester) async {
    // Hold get open so loading is painted; a sync fake finishes before pump.
    final gate = Completer<void>();
    repository.beforeGet = () => gate.future;

    await pumpHost(tester);

    final load = controller.load();
    await tester.pump();
    expect(find.byType(AvailabilityLoadingView), findsOneWidget);

    gate.complete();
    await load;
    await tester.pump();

    expect(find.byType(AvailabilityLoadingView), findsNothing);
    expect(find.byType(AvailabilityFooter), findsNothing);
  });

  testWidgets('should show the footer only after a date is selected',
      (tester) async {
    await pumpHost(tester);
    await controller.load();
    await tester.pump();

    expect(find.byType(AvailabilityFooter), findsNothing);

    controller.toggleDay(day(2026, 10, 18));
    await tester.pump();

    expect(find.byType(AvailabilityFooter), findsOneWidget);
    // 18 Oct 2026 is a Sunday (Phase 2 label said Friday in error).
    expect(find.text('Sun, 18 Oct'), findsOneWidget);
  });

  testWidgets('should hide the footer after discard restores the saved draft',
      (tester) async {
    await pumpHost(tester);
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));
    await tester.pump();

    await tester.tap(find.byKey(const Key('availability-discard')));
    await tester.pump();

    expect(find.byType(AvailabilityFooter), findsNothing);
    expect(find.text('Sun, 18 Oct'), findsNothing);
  });

  testWidgets('should keep ready calendar empty when load fails', (tester) async {
    repository.getResult = const Left(NetworkFailure('offline'));

    await pumpHost(tester);
    await controller.load();
    await tester.pump();

    expect(find.byType(AvailabilityLoadingView), findsNothing);
    expect(find.byType(RefreshIndicator), findsOneWidget);
    expect(find.text('empty'), findsOneWidget);
    expect(controller.selectedDates, isEmpty);
    expect(controller.errorMessage, isNotEmpty);
  });
}
