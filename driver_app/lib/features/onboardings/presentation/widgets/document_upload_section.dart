import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_slot.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/upload_format_note.dart';
import 'package:material_ui/material_ui.dart';

/// Upload slots for every side of a document plus the format note.
///
/// Reads picked images from [controller]; the parent rebuilds it on changes.
class DocumentUploadSection extends StatelessWidget {
  const DocumentUploadSection({
    super.key,
    required this.type,
    required this.slotLabels,
    required this.controller,
    required this.onSlotTap,
  });

  final DocumentType type;
  final Map<DocumentSide, String> slotLabels;
  final DocumentOnboardingController controller;
  final ValueChanged<DocumentSide> onSlotTap;

  @override
  Widget build(BuildContext context) {
    final size = type.sides.length > 1
        ? DocumentUploadSlotSize.compact
        : DocumentUploadSlotSize.regular;

    final slots = <Widget>[
      for (final side in type.sides)
        DocumentUploadSlot(
          label: slotLabels[side] ?? '',
          size: size,
          image: controller.imageFor(DocumentSlot(type, side)),
          isLoading: controller.isPicking(DocumentSlot(type, side)),
          onTap: () => onSlotTap(side),
          onRemove: () => controller.removeImage(DocumentSlot(type, side)),
        ),
    ];

    return Column(
      children: [
        if (slots.length == 1)
          slots.first
        else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var i = 0; i < slots.length; i++) ...[
                if (i > 0) const SizedBox(width: AppDimensions.space12),
                Expanded(child: slots[i]),
              ],
            ],
          ),
        const SizedBox(height: AppDimensions.space12),
        const UploadFormatNote(),
      ],
    );
  }
}
