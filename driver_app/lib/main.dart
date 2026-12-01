import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/core/navigation/app_navigator.dart';
import 'package:driver_app/core/notifications/push_notification_service.dart';
import 'package:driver_app/core/sync/evidence_upload_queue.dart';
import 'package:driver_app/features/splash/presentation/pages/splash_screen.dart';
import 'package:driver_app/shared/auth/auth_injector.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'config/routes/app_routes.dart';
import 'config/theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await PushNotificationService.instance.initialize();
  await dotenv.load(fileName: '.env');
  await DutyCacheStore.init();
  await EvidenceUploadQueue.init();
  runApp(
    ProviderScope(
      child: BlocProvider(
        create: (_) => AuthSessionInjector.createAuthUserBloc(),
        child: const MyApp(),
      ),
    ),
  );
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ScreenUtilInit(
      designSize: const Size(375, 812),
      minTextAdapt: true,
      splitScreenMode: true,
      builder: (context, child) {
        return MaterialApp(
          navigatorKey: appNavigatorKey,
          debugShowCheckedModeBanner: false,
          title: 'HireD Driver',
          theme: AppTheme.lightTheme,
          routes: AppRoutes.routes,
          home: const SplashScreen(),
        );
      },
    );
  }
}
