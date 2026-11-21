/// Config item from trip payload `customChecklistConfig`.
class CustomChecklistConfigItem {
  const CustomChecklistConfigItem({
    required this.id,
    required this.label,
    required this.required,
  });

  final String id;
  final String label;
  final bool required;

  factory CustomChecklistConfigItem.fromJson(Map<String, dynamic> json) {
    return CustomChecklistConfigItem(
      id: json['id'] as String? ?? '',
      label: json['label'] as String? ?? '',
      required: json['required'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'required': required,
      };
}

/// Driver completion row for OTHER_WORKS start (`customChecklistItems`).
///
/// Backend Zod requires `id` + `label` + `completed` (strict).
class CustomChecklistItemCompletion {
  const CustomChecklistItemCompletion({
    required this.id,
    required this.label,
    required this.completed,
  });

  final String id;
  final String label;
  final bool completed;

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'completed': completed,
      };

  factory CustomChecklistItemCompletion.fromJson(Map<String, dynamic> json) {
    return CustomChecklistItemCompletion(
      id: json['id'] as String? ?? '',
      label: json['label'] as String? ?? '',
      completed: json['completed'] as bool? ?? false,
    );
  }
}
