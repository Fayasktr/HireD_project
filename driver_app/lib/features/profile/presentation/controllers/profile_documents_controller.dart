import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_group.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';
import 'package:fpdart/fpdart.dart';

/// Screen state for Profile → Documents (profile documents API).
///
/// Keeps signed [DriverDocument.viewUrl] values in memory and refreshes when
/// [DriverDocument.viewUrlExpiresAt] is in the past.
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
  bool _isRefreshing = false;

  ProfileLoadPhase get phase => _phase;

  /// True while a background URL refresh is in flight (list stays visible).
  bool get isRefreshing => _isRefreshing;

  List<DriverDocument> get documents => List.unmodifiable(_documents);

  List<DriverDocumentGroup> get groups =>
      DriverDocumentGroup.fromDocuments(_documents);

  int get approvedGroupCount =>
      groups.where((g) => g.status == DocumentChecklistStatus.approved).length;

  int get totalGroupCount => groups.length;

  String? get errorMessage => _errorMessage;

  Future<void> load() => _fetchDocuments(keepPrevious: false);

  Future<void> retry() => load();

  Future<void> refresh() => _fetchDocuments(keepPrevious: _documents.isNotEmpty);

  /// Reloads the checklist when any signed view URL is past expiry.
  ///
  /// Keeps the existing list on screen (no full-page Loading) so returning from
  /// [ViewDocumentScreen] cannot get stuck on an empty loader.
  Future<void> ensureFreshList({DateTime? now}) async {
    if (_phase != ProfileLoadPhase.loaded || _documents.isEmpty) {
      await load();
      return;
    }
    final expired = _documents.any((d) => d.isViewUrlExpired(now));
    if (expired) await _fetchDocuments(keepPrevious: true);
  }

  Future<Either<Failure, List<DriverDocument>>> loadByType(
    DriverDocumentType type,
  ) {
    return _getDocumentsByType(type);
  }

  /// Returns cached sides for [type], refreshing via by-type API when URLs
  /// are past [DriverDocument.viewUrlExpiresAt].
  Future<Either<Failure, List<DriverDocument>>> ensureFreshByType(
    DriverDocumentType type, {
    DateTime? now,
  }) async {
    final cached = _documents
        .where((d) => d.documentType == type)
        .toList(growable: false);
    final needsRefresh = cached.isEmpty ||
        cached.any((d) => d.isViewUrlExpired(now));
    if (!needsRefresh) return Right(cached);

    try {
      final result = await _getDocumentsByType(type);
      result.fold(
        (_) {},
        (docs) {
          _mergeType(type, docs);
          notifyListeners();
        },
      );
      return result;
    } catch (_) {
      return const Left(ServerFailure());
    }
  }

  Future<void> _fetchDocuments({required bool keepPrevious}) async {
    final serial = ++_requestSerial;
    final previous = _documents;

    if (keepPrevious && previous.isNotEmpty) {
      _isRefreshing = true;
      notifyListeners();
    } else {
      _phase = ProfileLoadPhase.loading;
      _errorMessage = null;
      _documents = const [];
      _isRefreshing = false;
      notifyListeners();
    }

    // Let a rapid superseding load bump [_requestSerial] before we hit the network.
    await Future<void>.delayed(Duration.zero);
    if (serial != _requestSerial) return;

    try {
      final result = await _getDocuments();
      if (serial != _requestSerial) return;

      result.fold(
        (failure) {
          if (keepPrevious && previous.isNotEmpty) {
            // Keep showing stale list; surface the failure message for snackbars.
            _documents = previous;
            _phase = ProfileLoadPhase.loaded;
            _errorMessage = failure.message;
          } else {
            _phase = _mapFailure(failure);
            _errorMessage = failure.message;
            _documents = const [];
          }
        },
        (docs) {
          _documents = docs;
          _phase = ProfileLoadPhase.loaded;
          _errorMessage = null;
        },
      );
    } catch (_) {
      if (serial != _requestSerial) return;
      if (keepPrevious && previous.isNotEmpty) {
        _documents = previous;
        _phase = ProfileLoadPhase.loaded;
        _errorMessage = 'Something went wrong';
      } else {
        _phase = ProfileLoadPhase.error;
        _errorMessage = 'Something went wrong';
        _documents = const [];
      }
    } finally {
      if (serial == _requestSerial) {
        _isRefreshing = false;
        notifyListeners();
      }
    }
  }

  void _mergeType(DriverDocumentType type, List<DriverDocument> docs) {
    final others =
        _documents.where((d) => d.documentType != type).toList(growable: true);
    others.addAll(docs);
    _documents = others;
  }

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }
}
