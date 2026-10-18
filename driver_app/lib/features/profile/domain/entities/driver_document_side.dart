/// Document side from profile document APIs (`SINGLE` | `FRONT` | `BACK`).
enum DriverDocumentSide {
  single,
  front,
  back;

  static DriverDocumentSide fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'FRONT':
        return DriverDocumentSide.front;
      case 'BACK':
        return DriverDocumentSide.back;
      case 'SINGLE':
      default:
        return DriverDocumentSide.single;
    }
  }

  String get apiValue => switch (this) {
        DriverDocumentSide.single => 'SINGLE',
        DriverDocumentSide.front => 'FRONT',
        DriverDocumentSide.back => 'BACK',
      };
}
