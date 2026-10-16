import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:driver_app/features/concern/domain/usecases/create_concern.dart';
import 'package:driver_app/features/concern/domain/usecases/create_emergency_concern.dart';
import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/foundation.dart';
import 'package:fpdart/fpdart.dart';

/// Local form state for pre-trip / emergency concern sheets.
class ConcernFormController extends ChangeNotifier {
  ConcernFormController({
    required this.trip,
    required this.type,
    required this.createConcern,
    required this.createEmergency,
    this.validator = const ConcernInputValidator(),
  });

  final Trip trip;
  final ConcernType type;
  final ConcernInputValidator validator;
  final CreateConcernUseCase createConcern;
  final CreateEmergencyConcernUseCase createEmergency;

  String? _selectedReason;
  String _description = '';
  bool _isSubmitting = false;
  String? _errorMessage;

  String? get selectedReason => _selectedReason;
  String get description => _description;
  bool get isSubmitting => _isSubmitting;
  String? get errorMessage => _errorMessage;

  bool get canSubmit => validator.canSubmit(
    reason: _selectedReason,
    description: _description,
  );

  void selectReason(String reason) {
    _selectedReason = reason;
    _errorMessage = null;
    notifyListeners();
  }

  void updateDescription(String value) {
    _description = value;
    _errorMessage = null;
    notifyListeners();
  }

  Future<Either<Failure, CreateConcernResult>> submit() async {
    if (_isSubmitting) {
      return const Left(
        ValidationFailure('Concern submit already in progress'),
      );
    }
    if (!canSubmit) {
      return const Left(ValidationFailure('Concern form is incomplete'));
    }

    final reasonCode = _selectedReason!.trim();
    _isSubmitting = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final Either<Failure, CreateConcernResult> result;
      if (type == ConcernType.preTrip) {
        final reason = _parsePreTrip(reasonCode);
        if (reason == null) {
          result = const Left(ValidationFailure('Invalid concern reason'));
        } else {
          result = await createConcern(
            trip: trip,
            reason: reason,
            description: _description,
          );
        }
      } else {
        final reason = _parseEmergency(reasonCode);
        if (reason == null) {
          result = const Left(ValidationFailure('Invalid emergency reason'));
        } else {
          result = await createEmergency(
            trip: trip,
            reason: reason,
            description: _description,
          );
        }
      }

      result.fold(
        (failure) => _errorMessage = failure.message,
        (_) => _errorMessage = null,
      );
      return result;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  PreTripConcernReason? _parsePreTrip(String apiValue) {
    for (final reason in PreTripConcernReason.values) {
      if (reason.apiValue == apiValue) return reason;
    }
    return null;
  }

  EmergencyConcernReason? _parseEmergency(String apiValue) {
    for (final reason in EmergencyConcernReason.values) {
      if (reason.apiValue == apiValue) return reason;
    }
    return null;
  }
}
