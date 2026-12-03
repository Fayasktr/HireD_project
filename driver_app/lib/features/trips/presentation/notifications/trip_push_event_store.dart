import 'package:flutter/foundation.dart';

/// Last trip-edit / reassignment notice for list + details UI (FR-1101).
class TripPushNotice {
  const TripPushNotice({
    required this.tripId,
    required this.message,
    required this.revision,
    this.tripCode,
    this.reassigned = false,
  });

  final String tripId;
  final String? tripCode;
  final String message;
  final bool reassigned;

  /// Bumped on every push so listeners always rebuild.
  final int revision;
}

/// Shared bus: FCM trip-edit handler → Trips list / details refresh + banner.
class TripPushEventStore extends ChangeNotifier {
  TripPushNotice? _notice;
  int _listRefreshRevision = 0;
  int _pushReceivedRevision = 0;

  TripPushNotice? get notice => _notice;

  /// Bumped when trips list should reload from the network.
  int get listRefreshRevision => _listRefreshRevision;

  /// Bumped on every FCM data payload (foreground, opened, or initial).
  int get pushReceivedRevision => _pushReceivedRevision;

  /// Any push arrived — notifications list/badge should re-fetch.
  void notePushReceived() {
    _pushReceivedRevision++;
    notifyListeners();
  }

  void applyEdit({
    required String tripId,
    required String message,
    String? tripCode,
  }) {
    _listRefreshRevision++;
    _notice = TripPushNotice(
      tripId: tripId,
      tripCode: tripCode,
      message: message,
      revision: _listRefreshRevision,
    );
    notifyListeners();
  }

  void applyReassigned({
    required String tripId,
    required String message,
    String? tripCode,
  }) {
    _listRefreshRevision++;
    _notice = TripPushNotice(
      tripId: tripId,
      tripCode: tripCode,
      message: message,
      reassigned: true,
      revision: _listRefreshRevision,
    );
    notifyListeners();
  }

  void clearNotice() {
    if (_notice == null) return;
    _notice = null;
    notifyListeners();
  }

  @visibleForTesting
  void reset() {
    _notice = null;
    _listRefreshRevision = 0;
    _pushReceivedRevision = 0;
  }
}
