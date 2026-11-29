# Selective rebuild convention

When wiring HireD driver-app screens:

1. Prefer `ListenableBuilder` / `ValueListenableBuilder` / `BlocBuilder(buildWhen:)` / Riverpod `.select` around the **smallest** widget that needs the new value.
2. Do not call `setState` on the whole `Scaffold` for field typing, loading flags, or a single list item change.
3. Split noisy `ChangeNotifier`s when one controller drives header + list + CTA — expose focused listenables or rebuild scopes.
4. Skeletons must match real card geometry so layout does not jump.
5. Offline = `AppOfflineBanner`, never a full-screen takeover on list tabs.
