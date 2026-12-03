/// Vehicle-change handover confirmation sent on start.
class HandoverChecklist {
  const HandoverChecklist({
    required this.keyHandoverConfirmed,
    this.notes,
  });

  final bool keyHandoverConfirmed;
  final String? notes;

  Map<String, dynamic> toJson() => {
        'keyHandoverConfirmed': keyHandoverConfirmed,
        if (notes != null) 'notes': notes,
      };

  factory HandoverChecklist.fromJson(Map<String, dynamic>? json) {
    return HandoverChecklist(
      keyHandoverConfirmed: json?['keyHandoverConfirmed'] as bool? ?? false,
      notes: json?['notes'] as String?,
    );
  }
}
