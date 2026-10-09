/// An image the driver selected for a document slot.
class PickedDocumentImage {
  const PickedDocumentImage({
    required this.path,
    required this.name,
    required this.sizeInBytes,
  });

  /// Absolute path of the image on the device.
  final String path;

  /// File name including extension.
  final String name;

  final int sizeInBytes;

  /// Lower-case extension without the dot, e.g. `jpg`.
  String get extension {
    final dot = name.lastIndexOf('.');
    return dot == -1 ? '' : name.substring(dot + 1).toLowerCase();
  }
}
