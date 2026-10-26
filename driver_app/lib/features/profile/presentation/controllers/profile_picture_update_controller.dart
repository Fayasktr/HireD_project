import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_profile_picture.dart';
import 'package:flutter/foundation.dart';

/// Picks a selfie and uploads it via `/driver/me/profile-picture/*`.
class ProfilePictureUpdateController extends ChangeNotifier {
  ProfilePictureUpdateController({
    required DocumentImageRepository this._images,
    required UpdateDriverProfilePicture this._updateProfilePicture,
  });

  final DocumentImageRepository _images;
  final UpdateDriverProfilePicture _updateProfilePicture;

  bool _isBusy = false;
  bool _disposed = false;

  bool get isBusy => _isBusy;

  @override
  void notifyListeners() {
    if (!_disposed) super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  /// Opens [source], then compresses/uploads. Returns the new URL or a failure.
  Future<ProfilePictureUpdateResult> pickAndUpload(
    ImagePickSource source,
  ) async {
    if (_isBusy) return const ProfilePictureUpdateResult.busy();

    _isBusy = true;
    notifyListeners();

    final picked = await _images.pickImage(source);

    Failure? pickFailure;
    var cancelled = false;
    picked.fold(
      (error) => pickFailure = error,
      (image) {
        if (image == null) cancelled = true;
      },
    );

    if (pickFailure != null) {
      _isBusy = false;
      notifyListeners();
      return ProfilePictureUpdateResult.failure(pickFailure!);
    }
    if (cancelled) {
      _isBusy = false;
      notifyListeners();
      return const ProfilePictureUpdateResult.cancelled();
    }

    final image = picked.fold((_) => null, (value) => value)!;
    final outcome = await _updateProfilePicture(image);

    Failure? uploadFailure;
    String? url;
    outcome.fold(
      (error) => uploadFailure = error,
      (value) => url = value,
    );

    _isBusy = false;
    notifyListeners();

    if (uploadFailure != null) {
      return ProfilePictureUpdateResult.failure(uploadFailure!);
    }
    return ProfilePictureUpdateResult.success(url!);
  }
}

/// Result of the profile photo edit flow.
class ProfilePictureUpdateResult {
  const ProfilePictureUpdateResult._({
    this.url,
    this.failure,
    this.cancelled = false,
  });

  const ProfilePictureUpdateResult.success(String url) : this._(url: url);

  const ProfilePictureUpdateResult.failure(Failure failure)
      : this._(failure: failure);

  const ProfilePictureUpdateResult.cancelled() : this._(cancelled: true);

  const ProfilePictureUpdateResult.busy() : this._(cancelled: true);

  final String? url;
  final Failure? failure;
  final bool cancelled;

  bool get isSuccess => url != null && url!.isNotEmpty;
}
