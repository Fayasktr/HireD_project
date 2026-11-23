import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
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
import 'package:driver_app/features/trips/presentation/pages/trips_screen.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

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
  late int _index = widget.initialIndex;
  late final AvailabilityActionStore _availabilityActions =
      AvailabilityInjector.actionStore();

  @override
  void initState() {
    super.initState();
    _availabilityActions.addListener(_onAvailabilityActionChanged);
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

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthUserBloc, AuthUserState>(
      buildWhen: (previous, next) =>
          previous.isActiveDriver != next.isActiveDriver,
      builder: (context, state) {
        final isActive = state.isActiveDriver;
        final pages = isActive
            ? const <Widget>[
                TripsScreen(),
                AvailabilityScreen(),
                EarningsScreen(),
                HistoryScreen(),
                DriverProfileScreen(),
              ]
            : const <Widget>[
                HomeScreen(),
                DriverProfileScreen(),
              ];

        // Clamp index when switching between 2-tab and 5-tab shells.
        final safeIndex = _index.clamp(0, pages.length - 1);
        if (safeIndex != _index) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) setState(() => _index = safeIndex);
          });
        }

        final shell = NotificationListener<OpenProfileTabNotification>(
          onNotification: (_) {
            final profileIndex =
                MainShellScreen.profileTabIndex(isActiveDriver: isActive);
            if (_index != profileIndex) {
              setState(() => _index = profileIndex);
            }
            return true;
          },
          child: Scaffold(
            body: IndexedStack(index: safeIndex, children: pages),
            bottomNavigationBar: DecoratedBox(
              decoration: const BoxDecoration(
                color: AppColors.bottomNavBackground,
                border:
                    Border(top: BorderSide(color: AppColors.bottomNavBorder)),
              ),
              child: SafeArea(
                child: SizedBox(
                  height: 64,
                  child: Row(
                    children: isActive
                        ? [
                            Expanded(
                              child: _NavItem(
                                icon: Icons.directions_car_outlined,
                                selectedIcon: Icons.directions_car_rounded,
                                label: TripsStrings.tabLabel,
                                selected: safeIndex == 0,
                                onTap: () => setState(() => _index = 0),
                              ),
                            ),
                            Expanded(
                              child: _NavItem(
                                icon: Icons.calendar_today_outlined,
                                selectedIcon: Icons.calendar_today_rounded,
                                label: _ShellTabLabels.availability,
                                selected: safeIndex == 1,
                                showActionDot: _availabilityActions.needsAction,
                                onTap: () => setState(() => _index = 1),
                              ),
                            ),
                            Expanded(
                              child: _NavItem(
                                icon: Icons.account_balance_wallet_outlined,
                                selectedIcon:
                                    Icons.account_balance_wallet_rounded,
                                label: _ShellTabLabels.earnings,
                                selected: safeIndex == 2,
                                onTap: () => setState(() => _index = 2),
                              ),
                            ),
                            Expanded(
                              child: _NavItem(
                                icon: Icons.history_rounded,
                                selectedIcon: Icons.history_rounded,
                                label: _ShellTabLabels.history,
                                selected: safeIndex == 3,
                                onTap: () => setState(() => _index = 3),
                              ),
                            ),
                            Expanded(
                              child: _NavItem(
                                icon: Icons.person_outline_rounded,
                                selectedIcon: Icons.person_rounded,
                                label: _ShellTabLabels.profile,
                                selected: safeIndex == 4,
                                onTap: () => setState(() => _index = 4),
                              ),
                            ),
                          ]
                        : [
                            Expanded(
                              child: _NavItem(
                                icon: Icons.home_outlined,
                                selectedIcon: Icons.home_rounded,
                                label: HomeStrings.homeTab,
                                selected: safeIndex == 0,
                                onTap: () => setState(() => _index = 0),
                              ),
                            ),
                            Expanded(
                              child: _NavItem(
                                icon: Icons.person_outline_rounded,
                                selectedIcon: Icons.person_rounded,
                                label: _ShellTabLabels.profile,
                                selected: safeIndex == 1,
                                onTap: () => setState(() => _index = 1),
                              ),
                            ),
                          ],
                  ),
                ),
              ),
            ),
          ),
        );

        if (!isActive) return shell;
        return AvailabilityPromptHost(child: shell);
      },
    );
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
    final color = selected ? AppColors.primary : AppColors.tabInactive;

    return InkWell(
      onTap: onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(
                selected ? selectedIcon : icon,
                color: color,
                size: AppDimensions.iconMd,
              ),
              if (showActionDot)
                Positioned(
                  right: -2,
                  top: -2,
                  child: Semantics(
                    label: AvailabilityStrings.availabilityTabBadge,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: AppColors.error,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: color,
              fontSize: 11,
              fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
