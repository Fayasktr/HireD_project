import 'dart:async';

import 'package:driver_app/features/support/data/cache/support_contact_cache.dart';
import 'package:driver_app/features/support/domain/entities/support_contact.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Provider for dynamic or default support contact details.
final supportContactProvider =
    NotifierProvider<SupportContactNotifier, SupportContact>(
  SupportContactNotifier.new,
);

class SupportContactNotifier extends Notifier<SupportContact> {
  @override
  SupportContact build() {
    return SupportContactCache.read() ?? SupportContact.defaults;
  }

  void updateContact(SupportContact contact) {
    state = contact;
    unawaited(SupportContactCache.save(contact));
  }
}
