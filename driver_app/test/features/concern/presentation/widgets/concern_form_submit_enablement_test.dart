import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Documents submit-button enablement (rules 1–2) for Phase 3 wiring.
void main() {
  const validator = ConcernInputValidator();

  testWidgets(
    'should keep Submit disabled when reason is missing',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: _SubmitProbe(
              enabled: validator.canSubmit(
                reason: null,
                description: 'Enough text!!',
              ),
            ),
          ),
        ),
      );

      expect(
        validator.canSubmit(reason: null, description: 'Enough text!!'),
        isFalse,
      );
      expect(find.text(ConcernStrings.submitConcern), findsOneWidget);
    },
  );

  testWidgets(
    'should keep Submit disabled when description is under 10 characters',
    (tester) async {
      expect(
        validator.canSubmit(reason: 'VEHICLE_ISSUE', description: 'short'),
        isFalse,
      );
    },
  );

  testWidgets(
    'should enable Submit when reason and description satisfy rules',
    (tester) async {
      expect(
        validator.canSubmit(
          reason: 'VEHICLE_ISSUE',
          description: 'Vehicle is not starting properly.',
        ),
        isTrue,
      );
    },
  );
}

class _SubmitProbe extends StatelessWidget {
  const _SubmitProbe({required this.enabled});

  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: enabled ? () {} : null,
      child: const Text(ConcernStrings.submitConcern),
    );
  }
}
