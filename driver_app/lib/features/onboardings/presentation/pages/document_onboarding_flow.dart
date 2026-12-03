import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/consent_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_upload_screen.dart';
import 'package:material_ui/material_ui.dart';

/// Entry point of document onboarding.
///
/// Owns the [DocumentOnboardingController] for the whole flow: later steps are
/// pushed on top of this route, so the controller outlives all of them.
///
/// Entry shows the document info + consent screen first. When every
/// document is already uploaded (crash after upload, before submit), it
/// lands on the last document screen whose Continue submits for review.
class DocumentOnboardingFlow extends StatefulWidget {
  const DocumentOnboardingFlow({
    super.key,
    this.initialType,
    this.openConsent = false,
  });

  /// First document screen to show (defaults to first incomplete / DL).
  final DocumentType? initialType;

  /// Legacy splash flag — kept for compatibility; entry behaviour is now
  /// derived from the hydrated upload phases.
  final bool openConsent;

  @override
  State<DocumentOnboardingFlow> createState() => _DocumentOnboardingFlowState();
}

class _DocumentOnboardingFlowState extends State<DocumentOnboardingFlow> {
  late final DocumentOnboardingController _controller;
  bool _ready = false;
  late DocumentType _startType;
  bool _allUploaded = false;

  @override
  void initState() {
    super.initState();
    _controller = OnboardingInjector.createController();
    _startType = widget.initialType ?? DocumentType.drivingLicence;
    _prepare();
  }

  Future<void> _prepare() async {
    await _controller.hydrateUploadFlags();

    final start = widget.initialType ??
        DocumentType.values.firstWhere(
          (type) =>
              _controller.phaseFor(type) != DocumentUploadPhase.uploaded,
          orElse: () => DocumentType.drivingLicence,
        );

    final allUploaded = DocumentType.values.every(
      (type) => _controller.phaseFor(type) == DocumentUploadPhase.uploaded,
    );

    if (!mounted) return;
    setState(() {
      _startType = start;
      _allUploaded = allUploaded;
      _ready = true;
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) {
      return const Scaffold(
        backgroundColor: AppColors.background,
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (_allUploaded) {
      // Submit-retry state: Continue on this screen submits for review.
      return DocumentUploadScreen(
        type: DocumentType.values.last,
        controller: _controller,
      );
    }

    return DocumentInfoConsentScreen(
      controller: _controller,
      startType: _startType,
    );
  }
}
