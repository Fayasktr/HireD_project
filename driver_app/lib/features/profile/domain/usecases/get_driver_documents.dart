import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads the full document checklist for the Profile → Documents option.
class GetDriverDocuments {
  const GetDriverDocuments(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, List<DriverDocument>>> call() =>
      _repository.getDocuments();
}
