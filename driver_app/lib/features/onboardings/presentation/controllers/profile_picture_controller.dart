import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/onboarding_session_controller.dart';
import 'package:flutter/foundation.dart';

/// Presentation state for the mandatory onboarding profile-picture step.
class ProfilePictureController extends ChangeNotifier {
  ProfilePictureController(
    this._pickProfilePicture,
    this._uploadProfilePicture,
    this._resolveDriverName, {
    String? initialDriverName,
    OnboardingSessionController? session,
  }) : _driverName = initialDriverName?.trim() ?? '',
       _session = session,
       _image = session?.profileImage;

  final PickProfilePictureUseCase _pickProfilePicture;
  final UploadProfilePictureUseCase _uploadProfilePicture;
  final ResolveProfileDriverNameUseCase _resolveDriverName;

  /// Shared onboarding state — survives this screen being popped/rebuilt.
  final OnboardingSessionController? _session;

  String _driverName;
  PickedDocumentImage? _image;
  bool _isPicking = false;
  bool _isUploading = false;
  bool _disposed = false;

  @override
  void notifyListeners() {
    if (!_disposed) super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  String get driverName => _driverName;

  PickedDocumentImage? get image => _image;

  String? get imagePath => _image?.path;

  bool get hasImage => _image != null;

  bool get isPicking => _isPicking;

  bool get isUploading => _isUploading;

  /// Continue is enabled only when a selfie is selected and not uploading.
  bool get canContinue => hasImage && !_isUploading && !_isPicking;

  /// Loads the driver's display name for the avatar initial fallback.
  Future<void> loadDriverName() async {
    final name = await _resolveDriverName();
    if (name != null && name.trim().isNotEmpty) {
      _driverName = name.trim();
      notifyListeners();
    }
  }

  /// Opens the picker for [source] and stores a valid image for preview.
  Future<Failure?> pickImage(ImagePickSource source) async {
    if (_isPicking || _isUploading) return null;

    _isPicking = true;
    notifyListeners();

    // Pick → validate → compress (JPEG) → store compressed path for preview.
    final result = await _pickProfilePicture(source);

    Failure? failure;
    result.fold((error) => failure = error, (picked) {
      if (picked != null) {
        _image = picked;
        _session?.setProfileImage(picked);
      }
    });

    _isPicking = false;
    notifyListeners();
    return failure;
  }

  void clearImage() {
    if (_isUploading) return;
    _image = null;
    _session?.setProfileImage(null);
    notifyListeners();
  }

  /// Uploads the selected selfie. Requires [hasImage].
  ///
  /// No-op when this exact image was already uploaded in this session
  /// (driver went back and came forward again without changing it).
  Future<Failure?> uploadSelected() async {
    final selected = _image;
    if (selected == null) {
      return const ValidationFailure(
        'Please upload a clear selfie before continuing.',
      );
    }
    if (_isUploading) return null;
    if (_session?.isProfileImageUploaded(selected) ?? false) return null;

    _isUploading = true;
    notifyListeners();

    final result = await _uploadProfilePicture(selected);

    Failure? failure;
    result.fold((error) => failure = error, (_) {
      _session?.markProfileImageUploaded(selected);
    });

    _isUploading = false;
    notifyListeners();
    return failure;
  }
}
