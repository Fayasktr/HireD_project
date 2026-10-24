import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';

class DriverDocumentModel {
  const DriverDocumentModel({
    required this.documentType,
    required this.side,
    required this.status,
    this.originalFileName,
    this.contentType,
    this.sizeBytes,
    this.submittedAt,
    this.reviewedAt,
    this.rejectionReason,
    this.viewUrl,
    this.viewUrlExpiresAt,
  });

  final DriverDocumentType documentType;
  final DriverDocumentSide side;
  final DocumentChecklistStatus status;
  final String? originalFileName;
  final String? contentType;
  final int? sizeBytes;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  final String? rejectionReason;
  final String? viewUrl;
  final DateTime? viewUrlExpiresAt;

  factory DriverDocumentModel.fromJson(Map<String, dynamic> json) {
    return DriverDocumentModel(
      documentType: _parseDocumentType(json['documentType'] as String?),
      side: DriverDocumentSide.fromApi(json['side'] as String?),
      status: DocumentChecklistStatus.fromApi(
        json['status'] as String? ?? 'MISSING',
      ),
      originalFileName: json['originalFileName'] as String?,
      contentType: json['contentType'] as String?,
      sizeBytes: _parseInt(json['sizeBytes']),
      submittedAt: _parseDate(json['submittedAt']),
      reviewedAt: _parseDate(json['reviewedAt']),
      rejectionReason: json['rejectionReason'] as String?,
      viewUrl: json['viewUrl'] as String?,
      viewUrlExpiresAt: _parseDate(json['viewUrlExpiresAt']),
    );
  }

  DriverDocument toEntity() {
    return DriverDocument(
      documentType: documentType,
      side: side,
      status: status,
      originalFileName: originalFileName,
      contentType: contentType,
      sizeBytes: sizeBytes,
      submittedAt: submittedAt,
      reviewedAt: reviewedAt,
      rejectionReason: rejectionReason,
      viewUrl: viewUrl,
      viewUrlExpiresAt: viewUrlExpiresAt,
    );
  }

  static List<DriverDocumentModel> listFromEnvelope(Map<String, dynamic> json) {
    final data = json['data'];
    final list = data is List
        ? data
        : data is Map<String, dynamic> && data['documents'] is List
            ? data['documents'] as List
            : const <dynamic>[];

    return list
        .whereType<Map<String, dynamic>>()
        .map(DriverDocumentModel.fromJson)
        .toList(growable: false);
  }

  static DriverDocumentType _parseDocumentType(String? raw) {
    final value = (raw ?? '').toUpperCase();
    return DriverDocumentType.values.firstWhere(
      (t) => t.apiValue == value,
      orElse: () => DriverDocumentType.pcc,
    );
  }

  static int? _parseInt(Object? raw) {
    if (raw is int) return raw;
    if (raw is num) return raw.toInt();
    if (raw is String) return int.tryParse(raw);
    return null;
  }

  static DateTime? _parseDate(Object? raw) {
    if (raw is! String || raw.isEmpty) return null;
    return DateTime.tryParse(raw);
  }
}
