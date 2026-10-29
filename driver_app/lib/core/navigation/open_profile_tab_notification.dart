import 'package:flutter/widgets.dart';

/// Bubbles to [MainShellScreen] so error states can open the Profile tab
/// without inventing a second logout path.
class OpenProfileTabNotification extends Notification {
  const OpenProfileTabNotification();
}
