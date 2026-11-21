/// Four-side vehicle photo object keys / local paths for start evidence.
class VehiclePhotoSet {
  const VehiclePhotoSet({
    required this.front,
    required this.back,
    required this.left,
    required this.right,
  });

  final String front;
  final String back;
  final String left;
  final String right;

  bool get isComplete =>
      front.trim().isNotEmpty &&
      back.trim().isNotEmpty &&
      left.trim().isNotEmpty &&
      right.trim().isNotEmpty;

  Map<String, String> toJson() => {
        'front': front,
        'back': back,
        'left': left,
        'right': right,
      };

  factory VehiclePhotoSet.fromJson(Map<String, dynamic>? json) {
    return VehiclePhotoSet(
      front: json?['front'] as String? ?? '',
      back: json?['back'] as String? ?? '',
      left: json?['left'] as String? ?? '',
      right: json?['right'] as String? ?? '',
    );
  }
}
