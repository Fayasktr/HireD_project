import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/widgets/document_image_viewer.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

/// Profile → Documents → View one document type (front/back/single).
class ViewDocumentScreen extends StatefulWidget {
  const ViewDocumentScreen({
    super.key,
    required this.controller,
    required this.documentType,
  });

  final ProfileDocumentsController controller;
  final DriverDocumentType documentType;

  @override
  State<ViewDocumentScreen> createState() => _ViewDocumentScreenState();
}

class _ViewDocumentScreenState extends State<ViewDocumentScreen> {
  bool _loading = true;
  String? _error;
  List<DriverDocument> _sides = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final result = await widget.controller.ensureFreshByType(
      widget.documentType,
    );
    if (!mounted) return;
    result.fold(
      (failure) {
        setState(() {
          _loading = false;
          _error = failure.message.isNotEmpty
              ? failure.message
              : ProfileStrings.errorBody;
          _sides = const [];
        });
      },
      (docs) {
        setState(() {
          _loading = false;
          _error = null;
          _sides = docs;
        });
      },
    );
  }

  String get _typeName => DriverDocument.typeDisplayName(widget.documentType);

  IconData get _typeIcon {
    return switch (widget.documentType) {
      DriverDocumentType.drivingLicence => Icons.badge_outlined,
      DriverDocumentType.aadhaar => Icons.credit_card_outlined,
      DriverDocumentType.pan => Icons.article_outlined,
      DriverDocumentType.pcc => Icons.verified_user_outlined,
    };
  }

  Future<void> _openSide(DriverDocument doc) async {
    if (!doc.isViewable) {
      AppSnackBar.info(context, ProfileStrings.documentMissingHint);
      return;
    }
    if (doc.isViewUrlExpired()) {
      await _load();
      if (!mounted) return;
      final matches = _sides.where((d) => d.side == doc.side);
      final refreshed = matches.isEmpty ? null : matches.first;
      if (refreshed == null || !refreshed.isViewable) {
        AppSnackBar.error(context, ProfileStrings.documentImageLoadFailed);
        return;
      }
      await _openSide(refreshed);
      return;
    }

    final url = doc.viewUrl!.trim();
    if (doc.isImage) {
      await DocumentImageViewer.show(
        context,
        url: url,
        title: doc.displayName,
      );
      return;
    }

    final uri = Uri.tryParse(url);
    if (uri == null) {
      AppSnackBar.error(context, ProfileStrings.documentImageLoadFailed);
      return;
    }
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened && mounted) {
      AppSnackBar.error(context, ProfileStrings.documentImageLoadFailed);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.viewDocumentTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: _loading
          ? const ProfileLoadingView()
          : _error != null
              ? ProfileErrorView(
                  title: ProfileStrings.errorTitle,
                  body: _error!,
                  onRetry: _load,
                )
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(
                      AppDimensions.screenPaddingH,
                      AppDimensions.space16,
                      AppDimensions.screenPaddingH,
                      AppDimensions.screenPaddingBottom,
                    ),
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          DecoratedBox(
                            decoration: BoxDecoration(
                              color: AppColors.brandLight,
                              borderRadius: BorderRadius.circular(
                                AppDimensions.radiusMd,
                              ),
                            ),
                            child: SizedBox.square(
                              dimension: 48,
                              child: Icon(
                                _typeIcon,
                                color: AppColors.primary,
                                size: AppDimensions.iconMd,
                              ),
                            ),
                          ),
                          const SizedBox(width: AppDimensions.space12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  ProfileStrings.viewDocumentHeading(_typeName),
                                  style: AppTextStyles.titleMedium(
                                    color: AppColors.textPrimary,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: AppDimensions.space4),
                                Text(
                                  ProfileStrings.viewDocumentHint(_typeName),
                                  style: AppTextStyles.bodyMedium(
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: AppDimensions.space24),
                      for (final side in _sides) ...[
                        _DocumentSideCard(
                          document: side,
                          onView: () => _openSide(side),
                        ),
                        const SizedBox(height: AppDimensions.space16),
                      ],
                    ],
                  ),
                ),
    );
  }
}

class _DocumentSideCard extends StatelessWidget {
  const _DocumentSideCard({
    required this.document,
    required this.onView,
  });

  final DriverDocument document;
  final VoidCallback onView;

  String get _sideLabel {
    return switch (document.side) {
      DriverDocumentSide.front => ProfileStrings.documentFrontSide,
      DriverDocumentSide.back => ProfileStrings.documentBackSide,
      DriverDocumentSide.single => ProfileStrings.documentSingleSide,
    };
  }

  String get _viewLabel {
    return switch (document.side) {
      DriverDocumentSide.front => ProfileStrings.documentViewFront,
      DriverDocumentSide.back => ProfileStrings.documentViewBack,
      DriverDocumentSide.single => ProfileStrings.documentViewFile,
    };
  }

  String? get _verifiedLabel {
    final at = document.reviewedAt ?? document.submittedAt;
    if (at == null) return null;
    return 'Verified ${_formatMonthYear(at)}';
  }

  @override
  Widget build(BuildContext context) {
    final missing = document.status == DocumentChecklistStatus.missing;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                _sideLabel,
                style: AppTextStyles.bodyLarge(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            if (_verifiedLabel != null)
              Text(
                _verifiedLabel!,
                style: AppTextStyles.caption(color: AppColors.textMuted),
              ),
          ],
        ),
        const SizedBox(height: AppDimensions.space8),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          child: AspectRatio(
            aspectRatio: 16 / 10,
            child: Stack(
              fit: StackFit.expand,
              children: [
                ColoredBox(
                  color: AppColors.surfaceContainerHigh,
                  child: missing || !document.isViewable
                      ? Center(
                          child: Text(
                            ProfileStrings.documentMissingHint,
                            style: AppTextStyles.bodyMedium(
                              color: AppColors.textMuted,
                            ),
                          ),
                        )
                      : document.isImage
                          ? Image.network(
                              document.viewUrl!,
                              fit: BoxFit.cover,
                              color: Colors.black.withValues(alpha: 0.25),
                              colorBlendMode: BlendMode.darken,
                              errorBuilder: (_, __, ___) => const Center(
                                child: Icon(
                                  Icons.description_outlined,
                                  color: AppColors.textMuted,
                                  size: 40,
                                ),
                              ),
                            )
                          : const Center(
                              child: Icon(
                                Icons.picture_as_pdf_outlined,
                                color: AppColors.textMuted,
                                size: 40,
                              ),
                            ),
                ),
                if (document.status == DocumentChecklistStatus.approved)
                  const Positioned(
                    top: AppDimensions.space12,
                    right: AppDimensions.space12,
                    child: _CurrentBadge(),
                  ),
                if (!missing && document.isViewable)
                  Center(
                    child: SizedBox(
                      width: 200,
                      child: FilledButton.icon(
                        onPressed: onView,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.snackbarBackground,
                          foregroundColor: AppColors.onPrimary,
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppDimensions.space16,
                            vertical: AppDimensions.space12,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusMd,
                            ),
                          ),
                        ),
                        icon: Icon(
                          document.isImage
                              ? Icons.photo_outlined
                              : Icons.open_in_new_rounded,
                          size: AppDimensions.iconSm,
                        ),
                        label: Text(
                          _viewLabel,
                          style: AppTextStyles.buttonMedium(
                            color: AppColors.onPrimary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _CurrentBadge extends StatelessWidget {
  const _CurrentBadge();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.success,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space4,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.check_rounded,
              size: 14,
              color: AppColors.onPrimary,
            ),
            const SizedBox(width: AppDimensions.space4),
            Text(
              ProfileStrings.documentCurrentBadge,
              style: AppTextStyles.caption(
                color: AppColors.onPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

String _formatMonthYear(DateTime utc) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  final local = utc.toLocal();
  return '${months[local.month - 1]} ${local.year}';
}
