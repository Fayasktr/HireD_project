/// HireD note when the trip closed/released without a driver-raised issue.
class ClosureNote {
  const ClosureNote({
    required this.text,
    required this.at,
  });

  final String text;
  final DateTime at;
}
