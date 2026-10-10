import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/pages/availability_screen.dart';
import 'package:driver_app/features/earnings/presentation/pages/earnings_screen.dart';
import 'package:driver_app/features/history/presentation/pages/history_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_profile_screen.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/trips_screen.dart';
import 'package:flutter/material.dart';

/// Labels for root bottom navigation tabs.
class _ShellTabLabels {
  static const availability = 'Availability';
  static const earnings = 'Earnings';
  static const history = 'History';
  static const profile = 'Profile';
}

/// Root shell after auth/onboarding: tab stacks + bottom navigation.
class MainShellScreen extends StatefulWidget {
  const MainShellScreen({super.key, this.initialIndex = 0});

  final int initialIndex;

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  late int _index = widget.initialIndex;

  static const _pages = <Widget>[
    TripsScreen(),
    AvailabilityScreen(),
    EarningsScreen(),
    HistoryScreen(),
    DriverProfileScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(index: _index, children: _pages),
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(
          color: AppColors.bottomNavBackground,
          border: Border(top: BorderSide(color: AppColors.bottomNavBorder)),
        ),
        child: SafeArea(
          child: SizedBox(
            height: 64,
            child: Row(
              children: [
                Expanded(
                  child: _NavItem(
                    icon: Icons.directions_car_outlined,
                    selectedIcon: Icons.directions_car_rounded,
                    label: TripsStrings.tabLabel,
                    selected: _index == 0,
                    onTap: () => setState(() => _index = 0),
                  ),
                ),
                Expanded(
                  child: _NavItem(
                    icon: Icons.calendar_today_outlined,
                    selectedIcon: Icons.calendar_today_rounded,
                    label: _ShellTabLabels.availability,
                    selected: _index == 1,
                    onTap: () => setState(() => _index = 1),
                  ),
                ),
                Expanded(
                  child: _NavItem(
                    icon: Icons.account_balance_wallet_outlined,
                    selectedIcon: Icons.account_balance_wallet_rounded,
                    label: _ShellTabLabels.earnings,
                    selected: _index == 2,
                    onTap: () => setState(() => _index = 2),
                  ),
                ),
                Expanded(
                  child: _NavItem(
                    icon: Icons.history_rounded,
                    selectedIcon: Icons.history_rounded,
                    label: _ShellTabLabels.history,
                    selected: _index == 3,
                    onTap: () => setState(() => _index = 3),
                  ),
                ),
                Expanded(
                  child: _NavItem(
                    icon: Icons.person_outline_rounded,
                    selectedIcon: Icons.person_rounded,
                    label: _ShellTabLabels.profile,
                    selected: _index == 4,
                    onTap: () => setState(() => _index = 4),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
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
  });

  final IconData icon;
  final IconData selectedIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.primary : AppColors.tabInactive;

    return InkWell(
      onTap: onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            selected ? selectedIcon : icon,
            color: color,
            size: AppDimensions.iconMd,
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
