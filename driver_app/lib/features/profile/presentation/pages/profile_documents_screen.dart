import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:material_ui/material_ui.dart';

/// Profile → Documents entry. Delegates to [DriverDocumentsScreen].
class ProfileDocumentsScreen extends StatelessWidget {
  const ProfileDocumentsScreen({
    super.key,
    required this.controller,
  });

  final ProfileDocumentsController controller;

  @override
  Widget build(BuildContext context) {
    return DriverDocumentsScreen(controller: controller);
  }
}
