import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// One uploadable position: a [side] of a [type] of document.
class DocumentSlot {
  const DocumentSlot(this.type, this.side);

  final DocumentType type;
  final DocumentSide side;

  @override
  bool operator ==(Object other) =>
      other is DocumentSlot && other.type == type && other.side == side;

  @override
  int get hashCode => Object.hash(type, side);
}
