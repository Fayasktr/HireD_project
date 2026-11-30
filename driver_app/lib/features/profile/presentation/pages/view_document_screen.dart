import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_document.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/widgets/document_image_viewer.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

/// Profile document detail: browse existing files or replace missing/rejected sides.
enum ViewDocumentMode { view, update }

/// Reusable View / Update document screen.
///
/// Use [ViewDocumentScreen.view] to browse sides, or [ViewDocumentScreen.update]
/// to replace missing/rejected sides and submit for admin review.
class ViewDocumentScreen extends StatefulWidget {
  const ViewDocumentScreen.view({
    super.key,
    required this.controller,
    required this.documentType,
  })  : mode = ViewDocumentMode.view,
        uploadDocument = null,
        pickImage = null;

  const ViewDocumentScreen.update({
    super.key,
    required this.controller,
    required this.documentType,
    this.uploadDocument,
    this.pickImage,
  }) : mode = ViewDocumentMode.update;

  final ProfileDocumentsController controller;
  final DriverDocumentType documentType;
  final ViewDocumentMode mode;
  final UploadDriverDocument? uploadDocument;
  final PickDocumentImageUseCase? pickImage;

  bool get isUpdateMode => mode == ViewDocumentMode.update;

  @override
  State<ViewDocumentScreen> createState() => _ViewDocumentScreenState();
}

class _ViewDocumentScreenState extends State<ViewDocumentScreen> {
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  List<DriverDocument> _sides = const [];
  final Map<DriverDocumentSide, PickedDocumentImage> _picks = {};

  late final UploadDriverDocument _uploadDocument =
      widget.uploadDocument ?? ProfileInjector.createUploadDriverDocument();
  late final PickDocumentImageUseCase _pickImage =
      widget.pickImage ?? ProfileInjector.createPickDocumentImageUseCase();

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

  List<DriverDocument> get _sidesNeedingUpdate =>
      _sides.where((d) => d.canUpdate).toList(growable: false);

  bool get _canSubmit {
    if (!widget.isUpdateMode || _sidesNeedingUpdate.isEmpty) return false;
    return _sidesNeedingUpdate.every((d) => _picks.containsKey(d.side));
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

  Future<void> _pickForSide(DriverDocument doc) async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;
    final result = await _pickImage(source);
    if (!mounted) return;
    result.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (image) {
        if (image == null) return;
        setState(() => _picks[doc.side] = image);
      },
    );
  }

  Future<void> _submitUpdates() async {
    if (!_canSubmit) {
      AppSnackBar.info(context, ProfileStrings.documentUpdatePickRequired);
      return;
    }

    setState(() => _submitting = true);
    Failure? firstFailure;
    for (final side in _sidesNeedingUpdate) {
      final image = _picks[side.side];
      if (image == null) continue;
      final result = await _uploadDocument(
        documentType: widget.documentType,
        side: side.side,
        image: image,
      );
      final failure = result.fold((f) => f, (_) => null);
      if (failure != null) {
        firstFailure = failure;
        break;
      }
    }
    if (!mounted) return;
    setState(() => _submitting = false);

    if (firstFailure != null) {
      AppSnackBar.error(context, firstFailure.message);
      return;
    }

    await widget.controller.refresh();
    if (!mounted) return;
    AppSnackBar.success(context, ProfileStrings.documentUpdateSuccess);
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final isUpdate = widget.isUpdateMode;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          isUpdate
              ? ProfileStrings.updateDocumentTitle
              : ProfileStrings.viewDocumentTitle,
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
              : Column(
                  children: [
                    Expanded(
                      child: RefreshIndicator(
                        color: AppColors.primary,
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
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        isUpdate
                                            ? ProfileStrings
                                                .updateDocumentHeading(
                                                _typeName,
                                              )
                                            : ProfileStrings
                                                .viewDocumentHeading(_typeName),
                                        style: AppTextStyles.titleMedium(
                                          color: AppColors.textPrimary,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      const SizedBox(
                                        height: AppDimensions.space4,
                                      ),
                                      Text(
                                        isUpdate
                                            ? ProfileStrings.updateDocumentHint(
                                                _typeName,
                                              )
                                            : ProfileStrings.viewDocumentHint(
                                                _typeName,
                                              ),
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
                                isUpdateMode: isUpdate,
                                picked: _picks[side.side],
                                onView: () => _openSide(side),
                                onPick: side.canUpdate
                                    ? () => _pickForSide(side)
                                    : null,
                                onClearPick: _picks.containsKey(side.side)
                                    ? () => setState(
                                          () => _picks.remove(side.side),
                                        )
                                    : null,
                              ),
                              const SizedBox(height: AppDimensions.space16),
                            ],
                          ],
                        ),
                      ),
                    ),
                    if (isUpdate && _sidesNeedingUpdate.isNotEmpty)
                      PrimaryBottomBar(
                        label: ProfileStrings.documentSubmitUpdateCta,
                        onPressed: _submitUpdates,
                        enabled: _canSubmit,
                        isLoading: _submitting,
                      ),
                  ],
                ),
    );
  }
}

class _DocumentSideCard extends StatelessWidget {
  const _DocumentSideCard({
    required this.document,
    required this.isUpdateMode,
    required this.onView,
    this.picked,
    this.onPick,
    this.onClearPick,
  });

  final DriverDocument document;
  final bool isUpdateMode;
  final PickedDocumentImage? picked;
  final VoidCallback onView;
  final VoidCallback? onPick;
  final VoidCallback? onClearPick;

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

  String get _replaceLabel {
    return switch (document.side) {
      DriverDocumentSide.front => ProfileStrings.documentReplaceFront,
      DriverDocumentSide.back => ProfileStrings.documentReplaceBack,
      DriverDocumentSide.single => ProfileStrings.documentReplaceFile,
    };
  }

  String? get _statusCaption {
    if (document.status == DocumentChecklistStatus.rejected ||
        document.status == DocumentChecklistStatus.missing) {
      return document.status.label;
    }
    final at = document.reviewedAt ?? document.submittedAt;
    if (at == null) return document.status.label;
    return '${document.status.label} · ${_formatMonthYear(at)}';
  }

  String? get _rejectionReason {
    if (document.status != DocumentChecklistStatus.rejected) return null;
    final reason = document.rejectionReason?.trim();
    if (reason == null || reason.isEmpty) return null;
    return reason;
  }

  @override
  Widget build(BuildContext context) {
    final needsUpdate = isUpdateMode && document.canUpdate;
    final missing = document.status == DocumentChecklistStatus.missing;
    final showNetworkPreview =
        !needsUpdate && !missing && document.isViewable && picked == null;
    final rejectionReason = _rejectionReason;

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
            if (_statusCaption != null)
              Text(
                _statusCaption!,
                textAlign: TextAlign.end,
                style: AppTextStyles.caption(
                  color: document.status == DocumentChecklistStatus.rejected
                      ? AppColors.errorText
                      : AppColors.textMuted,
                ),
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
                  color: AppColors.brandLight,
                  child: picked != null
                      ? Image.file(
                          File(picked!.path),
                          fit: BoxFit.cover,
                        )
                      : showNetworkPreview
                          ? document.isImage
                              ? Image.network(
                                  document.viewUrl!,
                                  fit: BoxFit.cover,
                                  color: AppColors.brandDeep
                                      .withValues(alpha: 0.18),
                                  colorBlendMode: BlendMode.darken,
                                  errorBuilder: (_, _, _) =>
                                      const _EmptyDocumentPlaceholder(),
                                )
                              : const Center(
                                  child: Icon(
                                    Icons.picture_as_pdf_outlined,
                                    color: AppColors.primary,
                                    size: 40,
                                  ),
                                )
                          : const _EmptyDocumentPlaceholder(),
                ),
                if (needsUpdate)
                  Positioned(
                    left: AppDimensions.space12,
                    right: AppDimensions.space12,
                    bottom: AppDimensions.space12,
                    child: Row(
                      children: [
                        Expanded(
                          child: FilledButton.icon(
                            onPressed: onPick,
                            style: FilledButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: AppColors.onPrimary,
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.space12,
                                vertical: AppDimensions.space12,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(
                                  AppDimensions.radiusMd,
                                ),
                              ),
                            ),
                            icon: Icon(
                              picked == null
                                  ? Icons.upload_file_outlined
                                  : Icons.refresh_rounded,
                              size: AppDimensions.iconSm,
                            ),
                            label: Text(
                              picked == null
                                  ? ProfileStrings.documentUploadCta
                                  : _replaceLabel,
                              style: AppTextStyles.buttonMedium(
                                color: AppColors.onPrimary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                        if (picked != null && onClearPick != null) ...[
                          const SizedBox(width: AppDimensions.space8),
                          IconButton.filled(
                            onPressed: onClearPick,
                            style: IconButton.styleFrom(
                              backgroundColor: AppColors.surfaceCard,
                              foregroundColor: AppColors.error,
                            ),
                            icon: const Icon(Icons.close_rounded),
                          ),
                        ],
                      ],
                    ),
                  )
                else if (showNetworkPreview)
                  Center(
                    child: SizedBox(
                      width: 200,
                      child: FilledButton.icon(
                        onPressed: onView,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.primary,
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
        if (rejectionReason != null) ...[
          const SizedBox(height: AppDimensions.space8),
          _RejectionReasonCard(reason: rejectionReason),
        ],
      ],
    );
  }
}

class _RejectionReasonCard extends StatelessWidget {
  const _RejectionReasonCard({required this.reason});

  final String reason;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.errorLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.errorBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              ProfileStrings.documentRejectionReasonTitle,
              style: AppTextStyles.caption(
                color: AppColors.errorText,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              reason,
              style: AppTextStyles.bodySmall(color: AppColors.errorText),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyDocumentPlaceholder extends StatelessWidget {
  const _EmptyDocumentPlaceholder();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.image_not_supported_outlined,
            color: AppColors.primary,
            size: 36,
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            ProfileStrings.documentEmptyPlaceholder,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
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
