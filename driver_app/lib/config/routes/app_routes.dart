import 'package:driver_app/config/routes/route_names.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_up_screen.dart';
import 'package:flutter/material.dart';

class AppRoutes{
  static Map<String, WidgetBuilder> routes = {
    RouteNames.signup: (_) => SignUpScreen(),
  };
}