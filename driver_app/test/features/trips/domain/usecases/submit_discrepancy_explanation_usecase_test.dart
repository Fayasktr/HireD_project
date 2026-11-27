import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repo;
  late SubmitDiscrepancyExplanationUseCase useCase;

  setUp(() {
    repo = FakeTripRepository();
    useCase = SubmitDiscrepancyExplanationUseCase(repo);
  });

  test('rejects short explanation', () async {
    final result = await useCase(
      tripId: 't1',
      driverExplanation: 'too short',
    );
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repo.discrepancyExplanationCallCount, 0);
  });

  test('submits valid explanation', () async {
    final result = await useCase(
      tripId: 't1',
      driverExplanation: 'Highway diversion near Hebbal forced a longer detour.',
    );
    expect(result.isRight(), isTrue);
    expect(repo.discrepancyExplanationCallCount, 1);
    expect(
      repo.lastDriverExplanation,
      'Highway diversion near Hebbal forced a longer detour.',
    );
  });
}
