import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/shared/widgets/check_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Lists every document with local / upload status for the consent screen.
///
/// Each row listens to the controller and only rebuilds when that document's
/// phase or local-image readiness changes.
class ConsentDocumentsCard extends StatelessWidget {
  const ConsentDocumentsCard({super.key, required this.controller});

  final DocumentOnboardingController controller;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              OnboardingStrings.documentsSharingTitle,
              style: AppTextStyles.bodyMedium(
                color: AppColors.onSurface,
                fontWeight: FontWeight.w600,
              ),
            ),
            for (final type in DocumentType.values) ...[
              if (type.index > 0)
                const Divider(height: 1, color: AppColors.divider),
              _DocumentRow(type: type, controller: controller),
            ],
          ],
        ),
      ),
    );
  }
}

class _DocumentRow extends StatefulWidget {
  const _DocumentRow({
    required this.type,
    required this.controller,
  });

  final DocumentType type;
  final DocumentOnboardingController controller;

  @override
  State<_DocumentRow> createState() => _DocumentRowState();
}

class _DocumentRowState extends State<_DocumentRow> {
  late DocumentUploadPhase _phase;
  late bool _hasLocalImage;

  @override
  void initState() {
    super.initState();
    _readState();
    widget.controller.addListener(_onControllerChanged);
  }

  @override
  void didUpdateWidget(covariant _DocumentRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.controller != widget.controller) {
      oldWidget.controller.removeListener(_onControllerChanged);
      widget.controller.addListener(_onControllerChanged);
      _syncIfChanged();
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerChanged);
    super.dispose();
  }

  void _readState() {
    _phase = widget.controller.phaseFor(widget.type);
    _hasLocalImage = widget.controller.hasAllSidesSelected(widget.type);
  }

  void _onControllerChanged() => _syncIfChanged();

  void _syncIfChanged() {
    final phase = widget.controller.phaseFor(widget.type);
    final hasLocal = widget.controller.hasAllSidesSelected(widget.type);
    if (phase == _phase && hasLocal == _hasLocalImage) return;
    setState(() {
      _phase = phase;
      _hasLocalImage = hasLocal;
    });
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: AppDimensions.documentRowHeight,
      child: Row(
        children: [
          _DocumentStatusIcon(phase: _phase, hasLocalImage: _hasLocalImage),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Text(
              OnboardingStrings.documentName(widget.type),
              style: AppTextStyles.bodyMedium(
                color: AppColors.onSurface,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Text(
            _statusLabel(_phase, _hasLocalImage, widget.type),
            style: AppTextStyles.caption(
              color: _phase == DocumentUploadPhase.failed
                  ? AppColors.errorText
                  : AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  static String _statusLabel(
    DocumentUploadPhase phase,
    bool hasLocalImage,
    DocumentType type,
  ) {
    switch (phase) {
      case DocumentUploadPhase.uploading:
        return OnboardingStrings.documentUploading;
      case DocumentUploadPhase.uploaded:
        return OnboardingStrings.documentUploaded;
      case DocumentUploadPhase.failed:
        return OnboardingStrings.documentUploadFailed;
      case DocumentUploadPhase.idle:
        // Pre-upload screen: show what to keep ready for this document.
        return hasLocalImage
            ? OnboardingStrings.documentReady
            : OnboardingStrings.documentSidesHint(type);
    }
  }
}

/// Leading status glyph for one consent document row.
class _DocumentStatusIcon extends StatelessWidget {
  const _DocumentStatusIcon({
    required this.phase,
    required this.hasLocalImage,
  });

  final DocumentUploadPhase phase;
  final bool hasLocalImage;

  @override
  Widget build(BuildContext context) {
    switch (phase) {
      case DocumentUploadPhase.uploading:
        return const SizedBox.square(
          dimension: AppDimensions.checkBadgeSize,
          child: Padding(
            padding: EdgeInsets.all(2),
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
        );
      case DocumentUploadPhase.uploaded:
        return const CheckBadge(color: AppColors.success);
      case DocumentUploadPhase.failed:
        return const _StatusGlyph(
          background: AppColors.error,
          icon: Icons.close_rounded,
          iconColor: AppColors.surfaceCard,
        );
      case DocumentUploadPhase.idle:
        if (hasLocalImage) {
          return const _StatusGlyph(
            background: AppColors.brandLight,
            borderColor: AppColors.primary,
            icon: Icons.upload_outlined,
            iconColor: AppColors.primary,
          );
        }
        return const _StatusGlyph(
          background: AppColors.surfaceCard,
          borderColor: AppColors.borderStrong,
        );
    }
  }
}

class _StatusGlyph extends StatelessWidget {
  const _StatusGlyph({
    required this.background,
    this.borderColor,
    this.icon,
    this.iconColor,
  });

  final Color background;
  final Color? borderColor;
  final IconData? icon;
  final Color? iconColor;

  static const double _iconSize = 12;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: background,
        shape: BoxShape.circle,
        border: borderColor == null
            ? null
            : Border.all(color: borderColor!, width: 1.5),
      ),
      child: SizedBox.square(
        dimension: AppDimensions.checkBadgeSize,
        child: icon == null
            ? null
            : Center(
                child: Icon(
                  icon,
                  size: _iconSize,
                  color: iconColor,
                ),
              ),
      ),
    );
  }
}
