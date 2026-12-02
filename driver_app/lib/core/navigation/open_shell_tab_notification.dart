import 'package:flutter/widgets.dart';

/// Asks the shell to select a tab by its stable key name
/// ('trips', 'availability', 'earnings', 'history', 'profile').
class OpenShellTabNotification extends Notification {
  const OpenShellTabNotification(this.tabKeyName);

  final String tabKeyName;
}
