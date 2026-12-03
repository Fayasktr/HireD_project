/// Step input type for `OTHER_WORKS` dynamic checklist items.
enum CustomChecklistItemType {
  checkbox('checkbox'),
  photo('photo'),
  number('number'),
  text('text');

  const CustomChecklistItemType(this.apiValue);

  final String apiValue;

  /// Parses API `type`, defaulting missing/null/unknown values to [checkbox].
  static CustomChecklistItemType fromApi(Object? raw) {
    if (raw is! String) return CustomChecklistItemType.checkbox;
    switch (raw.trim().toLowerCase()) {
      case 'photo':
        return CustomChecklistItemType.photo;
      case 'number':
        return CustomChecklistItemType.number;
      case 'text':
        return CustomChecklistItemType.text;
      case 'checkbox':
      default:
        return CustomChecklistItemType.checkbox;
    }
  }
}

/// Config item from trip payload `customChecklistConfig`.
class CustomChecklistConfigItem {
  const CustomChecklistConfigItem({
    required this.id,
    required this.label,
    this.type = CustomChecklistItemType.checkbox,
    required this.required,
  });

  final String id;
  final String label;
  final CustomChecklistItemType type;
  final bool required;

  factory CustomChecklistConfigItem.fromJson(Map<String, dynamic> json) {
    return CustomChecklistConfigItem(
      id: json['id'] as String? ?? '',
      label: json['label'] as String? ?? '',
      type: CustomChecklistItemType.fromApi(json['type']),
      required: json['required'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'type': type.apiValue,
        'required': required,
      };
}

/// Driver completion row for OTHER_WORKS start (`customChecklistItems`).
class CustomChecklistItemCompletion {
  const CustomChecklistItemCompletion({
    required this.id,
    required this.label,
    this.type = CustomChecklistItemType.checkbox,
    required this.completed,
    this.photoPath,
    this.value,
  });

  final String id;
  final String label;
  final CustomChecklistItemType type;
  final bool completed;
  final String? photoPath;
  final Object? value;

  CustomChecklistItemCompletion copyWith({
    CustomChecklistItemType? type,
    bool? completed,
    String? photoPath,
    bool clearPhotoPath = false,
    Object? value,
    bool clearValue = false,
  }) {
    return CustomChecklistItemCompletion(
      id: id,
      label: label,
      type: type ?? this.type,
      completed: completed ?? this.completed,
      photoPath: clearPhotoPath ? null : (photoPath ?? this.photoPath),
      value: clearValue ? null : (value ?? this.value),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'type': type.apiValue,
        'completed': completed,
        if (photoPath != null && photoPath!.trim().isNotEmpty)
          'photoPath': photoPath,
        if (value != null) 'value': value,
      };

  factory CustomChecklistItemCompletion.fromJson(Map<String, dynamic> json) {
    return CustomChecklistItemCompletion(
      id: json['id'] as String? ?? '',
      label: json['label'] as String? ?? '',
      type: CustomChecklistItemType.fromApi(json['type']),
      completed: json['completed'] as bool? ?? false,
      photoPath: json['photoPath'] as String?,
      value: json['value'],
    );
  }
}
