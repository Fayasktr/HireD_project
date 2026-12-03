import 'dart:async';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/home/presentation/widgets/home_greeting_header.dart';
import 'package:driver_app/features/home/presentation/widgets/home_load_error_view.dart';
import 'package:driver_app/features/home/presentation/widgets/pending_verification_body.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Home tab for non-active drivers — greeting from `/me` + verification status.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  Timer? _autoTransitionTimer;
  bool _transitionTriggered = false;

  @override
  void initState() {
    super.initState();
    // Arriving here (e.g. right after onboarding) the bloc may still hold
    // the login seed — refresh /me so photo and driver code are current.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context
          .read<AuthUserBloc>()
          .add(const AuthUserRefreshRequested());
    });
  }

  @override
  void dispose() {
    _autoTransitionTimer?.cancel();
    super.dispose();
  }

  void _promoteToActive() {
    if (!mounted || _transitionTriggered) return;
    _transitionTriggered = true;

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
  }

  void _scheduleAutomaticTransition() {
    if (_transitionTriggered || _autoTransitionTimer?.isActive == true) return;
    _autoTransitionTimer = Timer(const Duration(seconds: 1), () {
      if (mounted) {
        _promoteToActive();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AsyncValue<OnboardingStatus>>(
      onboardingStatusProvider,
      (previous, next) {
        next.whenData((status) {
          if (status.isApproved) {
            _scheduleAutomaticTransition();
          }
        });
      },
    );

    final asyncStatus = ref.watch(onboardingStatusProvider);

    // If status already arrived as approved, schedule transition.
    final currentStatus = asyncStatus.asData?.value;
    if (currentStatus != null && currentStatus.isApproved) {
      _scheduleAutomaticTransition();
    }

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
                final String? imageUrl = authState.driverOrNull?.profileImageUrl;
                return HomeGreetingHeader(
                  driverName: hasAuthName ? authName : fallbackName, profileUrl: imageUrl
                );
              },
            ),
            Expanded(
              child: asyncStatus.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => HomeLoadErrorView(
                  message: error.toString().replaceFirst('Exception: ', ''),
                  onRetry: () =>
                      ref.read(onboardingStatusProvider.notifier).refresh(),
                ),
                data: (status) {
                  final body = PendingVerificationBody(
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
                            _promoteToActive();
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
                  );

                  // If driver is already verified/approved, prevent pull-to-refresh
                  if (status.isApproved) {
                    return body;
                  }

                  return RefreshIndicator(
                    onRefresh: () async {
                      // Pull-to-refresh must also reload /me, otherwise
                      // the header photo / driver code stay stale.
                      context
                          .read<AuthUserBloc>()
                          .add(const AuthUserRefreshRequested());
                      await ref
                          .read(onboardingStatusProvider.notifier)
                          .refresh();
                    },
                    child: body,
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
