import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_empty_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_home_header.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Trips tab — online empty state using authenticated driver from `/me`.
class TripsScreen extends StatefulWidget {
  const TripsScreen({super.key});

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> {
  bool _isOnline = true;
  TripFilter _filter = TripFilter.all;

  Future<void> _onRefresh() async {
    final bloc = context.read<AuthUserBloc>();
    final settled = bloc.stream.firstWhere(
      (state) => state is AuthUserLoaded || state is AuthUserFailure,
    );
    bloc.add(const AuthUserRefreshRequested());
    await settled;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          builder: (context, state) {
            final driver = state.driverOrNull;

            return Column(
              children: [
                TripsHomeHeader(
                  driverName: state.displayName,
                  isOnline: _isOnline,
                  onOnlineChanged: (value) => setState(() => _isOnline = value),
                ),
                if (state is AuthUserFailure && driver == null)
                  Expanded(
                    child: AppRefreshView(
                      onRefresh: _onRefresh,
                      fillViewport: true,
                      padding: const EdgeInsets.all(
                        AppDimensions.screenPaddingH,
                      ),
                      child: _ErrorState(
                        message: state.message,
                        onRetry: () => context
                            .read<AuthUserBloc>()
                            .add(const AuthUserRefreshRequested()),
                      ),
                    ),
                  )
                else ...[
                  TripFilterChips(
                    selected: _filter,
                    onSelected: (filter) => setState(() => _filter = filter),
                  ),
                  const SizedBox(height: AppDimensions.space8),
                  Expanded(
                    child: AppRefreshView(
                      onRefresh: _onRefresh,
                      fillViewport: true,
                      child: const TripsEmptyState(),
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: AppDimensions.space16),
          FilledButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    );
  }
}
