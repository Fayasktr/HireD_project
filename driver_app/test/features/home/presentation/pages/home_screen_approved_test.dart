import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/home/presentation/pages/home_screen.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeAuthUserBloc extends Bloc<AuthUserEvent, AuthUserState>
    implements AuthUserBloc {
  _FakeAuthUserBloc(super.initialState) {
    on<AuthUserDriverUpdated>((event, emit) {
      updatedDriver = event.driver;
      emit(AuthUserLoaded(event.driver));
    });
    on<AuthUserRefreshRequested>((event, emit) {
      refreshRequested = true;
    });
  }

  AuthenticatedDriver? updatedDriver;
  bool refreshRequested = false;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

OnboardingStatus _createStatus({required bool isApproved}) {
  return OnboardingStatus(
    driverId: 'driver-1',
    summaryStatus:
        isApproved ? OnboardingSummaryStatus.approved : OnboardingSummaryStatus.pending,
    status:
        isApproved ? OnboardingDriverStatus.approved : OnboardingDriverStatus.pendingReview,
    nextStep: isApproved ? 'COMPLETE' : 'UNDER_REVIEW',
    documents: const [],
  );
}

void main() {
  group('HomeScreen approved state and auto-navigation', () {
    testWidgets(
        'disables RefreshIndicator and triggers auto-navigation timer when approved',
        (tester) async {
      final fakeAuthBloc = _FakeAuthUserBloc(
        const AuthUserLoaded(
          AuthenticatedDriver(
            id: 'driver-1',
            status: 'PENDING_REVIEW',
            phone: '9876543210',
          ),
        ),
      );

      final approvedStatus = _createStatus(isApproved: true);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            onboardingStatusProvider.overrideWith(
              () => _StaticStatusNotifier(approvedStatus),
            ),
          ],
          child: BlocProvider<AuthUserBloc>.value(
            value: fakeAuthBloc,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const HomeScreen(),
            ),
          ),
        ),
      );

      await tester.pump();

      // RefreshIndicator should NOT be present when approved
      expect(find.byType(RefreshIndicator), findsNothing);

      // Advance timer by 1 second
      await tester.pump(const Duration(seconds: 1));

      // AuthUserBloc should have updated status to ACTIVE and requested refresh
      expect(fakeAuthBloc.updatedDriver?.isActive, isTrue);
      expect(fakeAuthBloc.refreshRequested, isTrue);
    });

    testWidgets('enables RefreshIndicator when status is not approved',
        (tester) async {
      final fakeAuthBloc = _FakeAuthUserBloc(
        const AuthUserLoaded(
          AuthenticatedDriver(
            id: 'driver-1',
            status: 'PENDING_REVIEW',
            phone: '9876543210',
          ),
        ),
      );

      final pendingStatus = _createStatus(isApproved: false);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            onboardingStatusProvider.overrideWith(
              () => _StaticStatusNotifier(pendingStatus),
            ),
          ],
          child: BlocProvider<AuthUserBloc>.value(
            value: fakeAuthBloc,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const HomeScreen(),
            ),
          ),
        ),
      );

      await tester.pump();

      // RefreshIndicator MUST be present when not approved
      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });
}

class _StaticStatusNotifier extends AsyncNotifier<OnboardingStatus>
    implements OnboardingStatusNotifier {
  _StaticStatusNotifier(this._initial);
  final OnboardingStatus _initial;

  @override
  Future<OnboardingStatus> build() async => _initial;

  @override
  Future<void> refresh() async {}
}
