import 'package:driver_app/features/concern/domain/entities/concern_status.dart';

/// Result returned after a successful create-concern call.
class CreateConcernResult {
  const CreateConcernResult({
    required this.concernId,
    required this.status,
    this.message = 'Concern created successfully',
  });

  final String concernId;
  final ConcernStatus status;
  final String message;
}
