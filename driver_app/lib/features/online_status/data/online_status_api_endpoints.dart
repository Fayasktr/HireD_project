import 'package:driver_app/core/constants/api_constants.dart';

/// Path strings for driver online / offline presence.
///
/// Relative to [ApiConstants.baseUrl] (`…/api/v1`).
class OnlineStatusApiEndpoints {
  OnlineStatusApiEndpoints._();

  /// `GET` / `PUT /api/v1/driver/me/online-status`
  static const String onlineStatus = ApiConstants.driverOnlineStatus;
}
