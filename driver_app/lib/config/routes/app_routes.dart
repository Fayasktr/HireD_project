import 'package:driver_app/config/routes/route_names.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_up_screen.dart';
import 'package:driver_app/features/splash/presentation/pages/splash_screen.dart';
import 'package:material_ui/material_ui.dart';

class AppRoutes {
  static Map<String, WidgetBuilder> routes = {
    RouteNames.splash: (_) => const SplashScreen(),
    RouteNames.signin: (_) => const SignInScreen(),
    RouteNames.signup: (_) => const SignUpScreen(),
  };
}