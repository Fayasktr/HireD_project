import 'package:driver_app/core/theme/app_theme.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_up_screen.dart';
import 'package:flutter/material.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'HireD Driver',
      theme: AppTheme.lightTheme,
      home: const SignUpScreen(),
    );
  }
}
