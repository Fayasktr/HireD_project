import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';

/// One local image ready to be uploaded for a document side.
class DocumentSideUpload {
  const DocumentSideUpload({
    required this.side,
    required this.filePath,
    required this.originalFileName,
  });

  /// `null` for single-file documents (PAN, PCC) — side is omitted in the API.
  final DocumentSide? side;
  final String filePath;
  final String originalFileName;
}
