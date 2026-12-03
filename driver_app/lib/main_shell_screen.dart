import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
import 'package:driver_app/core/navigation/open_shell_tab_notification.dart';
import 'package:driver_app/features/availability/di/availability_injector.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/pages/availability_screen.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_prompt_host.dart';
import 'package:driver_app/features/earnings/presentation/pages/earnings_screen.dart';
import 'package:driver_app/features/history/presentation/pages/pages/history_screen.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/pages/home_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_profile_screen.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_push_host.dart';
import 'package:driver_app/features/trips/presentation/pages/trips_screen.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Stable tab keys — never route by raw index across 2↔5 tab flips.
enum ShellTabKey { home, trips, availability, earnings, history, profile }

/// Labels for root bottom navigation tabs.
class _ShellTabLabels {
  static const availability = 'Availability';
  static const earnings = 'Earnings';
  static const history = 'History';
  static const profile = 'Profile';
}

/// Root shell after auth/onboarding: tab stacks + bottom navigation.
///
/// Active drivers get the full five-tab shell. Pending / rejected / suspended
/// drivers get Home (verification) + Profile only.
class MainShellScreen extends StatefulWidget {
  const MainShellScreen({super.key, this.initialIndex = 0});

  final int initialIndex;

  /// Profile is always the last tab in either shell layout.
  @visibleForTesting
  static int profileTabIndex({required bool isActiveDriver}) =>
      isActiveDriver ? 4 : 1;

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  late ShellTabKey _tabKey;
  late final AvailabilityActionStore _availabilityActions =
      AvailabilityInjector.actionStore();

  static const _activeTabs = <ShellTabKey>[
    ShellTabKey.trips,
    ShellTabKey.availability,
    ShellTabKey.earnings,
    ShellTabKey.history,
    ShellTabKey.profile,
  ];

  static const _pendingTabs = <ShellTabKey>[
    ShellTabKey.home,
    ShellTabKey.profile,
  ];

  @override
  void initState() {
    super.initState();
    _tabKey = _tabKeyFromInitialIndex(widget.initialIndex, assumeActive: true);
    _availabilityActions.addListener(_onAvailabilityActionChanged);
  }

  ShellTabKey _tabKeyFromInitialIndex(int index, {required bool assumeActive}) {
    final tabs = assumeActive ? _activeTabs : _pendingTabs;
    if (index < 0 || index >= tabs.length) return tabs.first;
    return tabs[index];
  }

  @override
  void dispose() {
    _availabilityActions.removeListener(_onAvailabilityActionChanged);
    super.dispose();
  }

  void _onAvailabilityActionChanged() {
    if (!mounted) return;
    setState(() {});
  }

  void _selectTab(ShellTabKey key) {
    if (_tabKey == key) return;
    setState(() => _tabKey = key);
  }

  ShellTabKey? _tabKeyFromName(String name) {
    for (final key in ShellTabKey.values) {
      if (key.name == name) return key;
    }
    return null;
  }

  Widget _pageFor(ShellTabKey key) {
    switch (key) {
      case ShellTabKey.home:
        return const HomeScreen();
      case ShellTabKey.trips:
        return const TripsScreen();
      case ShellTabKey.availability:
        return const AvailabilityScreen();
      case ShellTabKey.earnings:
        return const EarningsScreen();
      case ShellTabKey.history:
        return const HistoryScreen();
      case ShellTabKey.profile:
        return const DriverProfileScreen();
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthUserBloc, AuthUserState>(
      buildWhen: (previous, next) =>
          previous.isActiveDriver != next.isActiveDriver,
      builder: (context, state) {
        final isActive = state.isActiveDriver;
        final tabs = isActive ? _activeTabs : _pendingTabs;

        // Keep profile (or other shared key) when flipping 2↔5 tabs.
        var selectedKey = tabs.contains(_tabKey) ? _tabKey : tabs.first;
        if (selectedKey != _tabKey) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) setState(() => _tabKey = selectedKey);
          });
        }

        final pages = tabs.map(_pageFor).toList(growable: false);
        final safeIndex = tabs.indexOf(selectedKey);

        final shell = NotificationListener<OpenShellTabNotification>(
          onNotification: (notification) {
            final key = _tabKeyFromName(notification.tabKeyName);
            if (key != null) _selectTab(key);
            return true;
          },
          child: NotificationListener<OpenProfileTabNotification>(
            onNotification: (_) {
              _selectTab(ShellTabKey.profile);
              return true;
            },
          child: Scaffold(
            body: IndexedStack(index: safeIndex, children: pages),
            bottomNavigationBar: DecoratedBox(
              decoration: const BoxDecoration(
                color: AppColors.surface,
                border:
                    Border(top: BorderSide(color: AppColors.borderDefault)),
              ),
              child: SafeArea(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: SizedBox(
                    height: AppDimensions.bottomNavHeight,
                    child: ListenableBuilder(
                      listenable: _availabilityActions,
                      builder: (context, _) {
                        return Row(
                          children: [
                            for (final key in tabs)
                              Expanded(
                                child: _NavItem(
                                  icon: _iconFor(key, selected: false),
                                  selectedIcon: _iconFor(key, selected: true),
                                  label: _labelFor(key),
                                  selected: selectedKey == key,
                                  showActionDot: key == ShellTabKey.availability &&
                                      _availabilityActions.needsAction,
                                  onTap: () => _selectTab(key),
                                ),
                              ),
                          ],
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
          ),
        );

        if (!isActive) return shell;
        return AvailabilityPromptHost(
          child: TripPushHost(child: shell),
        );
      },
    );
  }

  static IconData _iconFor(ShellTabKey key, {required bool selected}) {
    switch (key) {
      case ShellTabKey.home:
        return selected ? Icons.home_rounded : Icons.home_outlined;
      case ShellTabKey.trips:
        return selected
            ? Icons.directions_car_rounded
            : Icons.directions_car_outlined;
      case ShellTabKey.availability:
        return selected
            ? Icons.calendar_today_rounded
            : Icons.calendar_today_outlined;
      case ShellTabKey.earnings:
        return selected
            ? Icons.account_balance_wallet_rounded
            : Icons.account_balance_wallet_outlined;
      case ShellTabKey.history:
        return Icons.history_rounded;
      case ShellTabKey.profile:
        return selected ? Icons.person_rounded : Icons.person_outline_rounded;
    }
  }

  static String _labelFor(ShellTabKey key) {
    switch (key) {
      case ShellTabKey.home:
        return HomeStrings.homeTab;
      case ShellTabKey.trips:
        return TripsStrings.tabLabel;
      case ShellTabKey.availability:
        return _ShellTabLabels.availability;
      case ShellTabKey.earnings:
        return _ShellTabLabels.earnings;
      case ShellTabKey.history:
        return _ShellTabLabels.history;
      case ShellTabKey.profile:
        return _ShellTabLabels.profile;
    }
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    required this.selected,
    required this.onTap,
    this.showActionDot = false,
  });

  final IconData icon;
  final IconData selectedIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final bool showActionDot;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.primary : AppColors.textMuted;

    return InkWell(
      onTap: onTap,
      child: SizedBox(
        height: AppDimensions.bottomNavHeight,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                SizedBox(
                  width: AppDimensions.iconButtonTarget,
                  height: AppDimensions.iconButtonTarget,
                  child: Icon(
                    selected ? selectedIcon : icon,
                    color: color,
                    size: AppDimensions.bottomNavIconSize,
                  ),
                ),
                if (showActionDot)
                  Positioned(
                    right: 6,
                    top: 6,
                    child: Semantics(
                      label: AvailabilityStrings.availabilityTabBadge,
                      child: Container(
                        width: 8,
                        height: 8,
                        decoration: const BoxDecoration(
                          color: AppColors.primary,
                          shape: BoxShape.circle,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: color,
                fontSize: 11,
                height: 14 / 11,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
