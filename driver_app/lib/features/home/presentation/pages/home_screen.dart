import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/home/presentation/widgets/home_greeting_header.dart';
import 'package:driver_app/features/home/presentation/widgets/pending_verification_body.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Home tab for non-active drivers — greeting from `/me` + verification status.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncStatus = ref.watch(onboardingStatusProvider);

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: Column(
          children: [
            BlocBuilder<AuthUserBloc, AuthUserState>(
              builder: (context, authState) {
                final authName = authState.driverOrNull?.fullName?.trim();
                final hasAuthName = authName != null && authName.isNotEmpty;
                final fallbackName =
                    asyncStatus.asData?.value.displayName ?? 'Driver';
                return HomeGreetingHeader(
                  driverName: hasAuthName ? authName : fallbackName,
                );
              },
            ),
            Expanded(
              child: asyncStatus.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => _ErrorState(
                  message: error.toString().replaceFirst('Exception: ', ''),
                  onRetry: () =>
                      ref.read(onboardingStatusProvider.notifier).refresh(),
                ),
                data: (status) => RefreshIndicator(
                  onRefresh: () =>
                      ref.read(onboardingStatusProvider.notifier).refresh(),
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
                                  : HomeStrings.statusUpdated,
                            );
                          } else if (updated.isApproved) {
                            AppSnackBar.success(
                              context,
                              (message != null && message.isNotEmpty)
                                  ? message
                                  : HomeStrings.statusUpdated,
                            );
                            // Approved → flip shell to Trips immediately, then
                            // confirm with `/me` (status API can lead `/me`).
                            final authBloc = context.read<AuthUserBloc>();
                            final current = authBloc.state.driverOrNull;
                            if (current != null && !current.isActive) {
                              authBloc.add(
                                AuthUserDriverUpdated(
                                  current.copyWith(status: 'ACTIVE'),
                                ),
                              );
                            }
                            authBloc.add(const AuthUserRefreshRequested());
                          } else {
                            AppSnackBar.success(
                              context,
                              HomeStrings.statusUpdated,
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
                          builder: (_) => DriverDocumentsScreen(
                            controller: ProfileInjector
                                .createProfileDocumentsController(),
                          ),
                        ),
                      );
                    },
                  ),
                ),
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
