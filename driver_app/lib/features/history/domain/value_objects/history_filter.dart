/// List filter for Trip History (`all` | `completed` | `issues`).
enum HistoryFilter {
  all,
  completed,
  issues,
}

extension HistoryFilterApi on HistoryFilter {
  String get apiValue {
    switch (this) {
      case HistoryFilter.all:
        return 'all';
      case HistoryFilter.completed:
        return 'completed';
      case HistoryFilter.issues:
        return 'issues';
    }
  }
}
