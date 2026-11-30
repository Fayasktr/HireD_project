import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_slot.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/why_we_need_this_card.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Re-upload a missing or rejected document side.
class UpdateDocumentScreen extends ConsumerStatefulWidget {
  const UpdateDocumentScreen({super.key, required this.item});

  final DocumentChecklistItem item;

  @override
  ConsumerState<UpdateDocumentScreen> createState() =>
      _UpdateDocumentScreenState();
}

class _UpdateDocumentScreenState extends ConsumerState<UpdateDocumentScreen> {
  late final DocumentOnboardingController _controller;
  bool _isSubmitting = false;

  DocumentType get _type => widget.item.uiDocumentType;

  DocumentSide get _side => widget.item.uiSide ?? DocumentSide.front;

  DocumentSlot get _slot => DocumentSlot(_type, _side);

  @override
  void initState() {
    super.initState();
    _controller = OnboardingInjector.createController();
    _controller.addListener(_onChanged);
  }

  @override
  void dispose() {
    _controller
      ..removeListener(_onChanged)
      ..dispose();
    super.dispose();
  }

  void _onChanged() => setState(() {});

  Future<void> _onSlotTap() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;
    final failure = await _controller.pickImage(_slot, source);
    if (failure != null && mounted) {
      AppSnackBar.error(context, failure.message);
    }
  }

  Future<void> _onSubmit() async {
    if (_controller.imageFor(_slot) == null) return;

    setState(() => _isSubmitting = true);
    final failure = await _controller.uploadSingleDocument(
      type: _type,
      sides: [_side],
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    if (failure != null) {
      AppSnackBar.error(context, failure.message);
      return;
    }

    await ref.read(onboardingStatusProvider.notifier).refresh();
    if (!mounted) return;
    AppSnackBar.success(context, 'Document updated');
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final image = _controller.imageFor(_slot);
    final hasImage = image != null;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          HomeStrings.updateDocumentsTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space16,
                AppDimensions.screenPaddingH,
                AppDimensions.screenPaddingBottom,
              ),
              children: [
                Text(
                  widget.item.displayName,
                  style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
                ),
                const SizedBox(height: AppDimensions.space8),
                if (widget.item.rejectionReason != null &&
                    widget.item.rejectionReason!.isNotEmpty) ...[
                  Text(
                    '${HomeStrings.rejectionPrefix}${widget.item.rejectionReason}',
                    style: AppTextStyles.bodyMedium(color: AppColors.errorText),
                  ),
                  const SizedBox(height: AppDimensions.space16),
                ],
                WhyWeNeedThisCard(
                  message:
                      'Upload a clear photo of your ${widget.item.displayName} '
                      'so HireD can continue verification.',
                ),
                const SizedBox(height: AppDimensions.space20),
                DocumentUploadSlot(
                  label: widget.item.displayName,
                  size: DocumentUploadSlotSize.regular,
                  image: image,
                  onTap: _onSlotTap,
                  onRemove: hasImage ? () => _controller.removeImage(_slot) : null,
                ),
              ],
            ),
          ),
          PrimaryBottomBar(
            label: HomeStrings.updateCta,
            enabled: hasImage && !_isSubmitting,
            isLoading: _isSubmitting,
            onPressed: _onSubmit,
          ),
        ],
      ),
    );
  }
}
