import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/home/presentation/widgets/pending_verification_body.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_empty_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_home_header.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Trips tab — online empty state (or pending verification when not active).
class TripsScreen extends ConsumerStatefulWidget {
  const TripsScreen({super.key});

  @override
  ConsumerState<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends ConsumerState<TripsScreen> {
  bool _isOnline = true;
  TripFilter _filter = TripFilter.all;

  @override
  Widget build(BuildContext context) {
    final asyncStatus = ref.watch(onboardingStatusProvider);
    final driverName = asyncStatus.asData?.value.displayName ?? 'Driver';

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: Column(
          children: [
            TripsHomeHeader(
              driverName: driverName,
              isOnline: _isOnline,
              onOnlineChanged: (value) => setState(() => _isOnline = value),
            ),
            Expanded(
              child: asyncStatus.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => _ErrorState(
                  message: error.toString().replaceFirst('Exception: ', ''),
                  onRetry: () =>
                      ref.read(onboardingStatusProvider.notifier).refresh(),
                ),
                data: (status) {
                  if (!status.isApproved) {
                    return RefreshIndicator(
                      onRefresh: () => ref
                          .read(onboardingStatusProvider.notifier)
                          .refresh(),
                      child: PendingVerificationBody(
                        status: status,
                        isRefreshing: asyncStatus.isRefreshing,
                        onCheckStatus: () async {
                          await ref
                              .read(onboardingStatusProvider.notifier)
                              .refresh();
                          if (!context.mounted) return;
                          final next = ref.read(onboardingStatusProvider);
                          next.whenOrNull(
                            data: (updated) {
                              final message = updated.message?.trim();
                              if (updated.isRejected) {
                                AppSnackBar.error(
                                  context,
                                  (message != null && message.isNotEmpty)
                                      ? message
                                      : 'Status updated',
                                );
                              } else {
                                AppSnackBar.success(
                                  context,
                                  (message != null && message.isNotEmpty)
                                      ? message
                                      : 'Status updated',
                                );
                              }
                            },
                            error: (e, _) => AppSnackBar.error(
                              context,
                              e.toString().replaceFirst('Exception: ', ''),
                            ),
                          );
                        },
                        onViewDocuments: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const DriverDocumentsScreen(),
                            ),
                          );
                        },
                      ),
                    );
                  }

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TripFilterChips(
                        selected: _filter,
                        onSelected: (filter) =>
                            setState(() => _filter = filter),
                      ),
                      const SizedBox(height: AppDimensions.space8),
                      const Expanded(child: TripsEmptyState()),
                    ],
                  );
                },
              ),
            ),
          ],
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
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: AppDimensions.space16),
            FilledButton(onPressed: onRetry, child: const Text('Retry')),
          ],
        ),
      ),
    );
  }
}
