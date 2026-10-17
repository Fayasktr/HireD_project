/// Builds a `tel:` [Uri] from a raw phone string. Returns null when empty.
Uri? telUri(String phone) {
  final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
  if (cleaned.isEmpty) return null;
  return Uri(scheme: 'tel', path: cleaned);
}
