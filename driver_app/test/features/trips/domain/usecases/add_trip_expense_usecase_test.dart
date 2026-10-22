import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late AddTripExpenseUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = AddTripExpenseUseCase(repository);
  });

  test(
    'should reject adding expense when trip is not Ongoing',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        type: ExpenseType.toll,
        amount: 120,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.addExpenseCallCount, 0);
    },
  );

  // Rule 11
  test(
    'should reject amount that is zero or negative',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      for (final amount in [0.0, -1.0, -0.01]) {
        final result = await useCase(
          trip: trip,
          type: ExpenseType.fuel,
          amount: amount,
        );
        expect(
          result.getLeft().toNullable(),
          isA<ValidationFailure>(),
          reason: 'amount=$amount',
        );
      }
      expect(repository.addExpenseCallCount, 0);
    },
  );

  // Rule 11
  test(
    'should reject amount with more than 2 decimal places',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        type: ExpenseType.parking,
        amount: 10.123,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.addExpenseCallCount, 0);
    },
  );

  // Rule 11
  test(
    'should accept amount with up to 2 decimal places',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        type: ExpenseType.toll,
        amount: 120.50,
      );

      expect(result.isRight(), isTrue);
      expect(repository.lastExpenseAmount, 120.50);
      expect(repository.lastExpenseType, ExpenseType.toll);
    },
  );

  // Rule 6
  test(
    'should send only one expense request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final first = useCase(
        trip: trip,
        type: ExpenseType.fuel,
        amount: 100,
      );
      final second = useCase(
        trip: trip,
        type: ExpenseType.fuel,
        amount: 100,
      );
      await Future.wait([first, second]);

      expect(repository.addExpenseCallCount, 1);
    },
  );

  // Rule 16
  test(
    'should return NetworkFailure when repository fails',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.addExpenseResult = const Left(NetworkFailure());

      final result = await useCase(
        trip: trip,
        type: ExpenseType.fuel,
        amount: 50,
      );

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    },
  );
}
