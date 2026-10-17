import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';
import 'package:fpdart/fpdart.dart';

/// Screen state for Profile → Documents (profile documents API).
class ProfileDocumentsController extends ChangeNotifier {
  ProfileDocumentsController({
    required GetDriverDocuments getDocuments,
    required GetDriverDocumentsByType getDocumentsByType,
  }) : this._(getDocuments, getDocumentsByType);

  ProfileDocumentsController._(this._getDocuments, this._getDocumentsByType);

  final GetDriverDocuments _getDocuments;
  final GetDriverDocumentsByType _getDocumentsByType;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  List<DriverDocument> _documents = const [];
  String? _errorMessage;
  int _requestSerial = 0;

  ProfileLoadPhase get phase => _phase;

  List<DriverDocument> get documents => List.unmodifiable(_documents);

  String? get errorMessage => _errorMessage;

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _documents = const [];
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final result = await _getDocuments();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      result.fold(
        (failure) {
          _phase = _mapFailure(failure);
          _errorMessage = failure.message;
          _documents = const [];
        },
        (docs) {
          _documents = docs;
          _phase = ProfileLoadPhase.loaded;
          _errorMessage = null;
        },
      );
      notifyListeners();
      if (!done.isCompleted) done.complete();
    });
    return done.future;
  }

  Future<void> retry() => load();

  Future<void> refresh() => load();

  Future<Either<Failure, List<DriverDocument>>> loadByType(
    DriverDocumentType type,
  ) {
    return _getDocumentsByType(type);
  }

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }
}
