import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Full-screen pinch-zoom viewer for a signed document image URL.
class DocumentImageViewer {
  DocumentImageViewer._();

  static Future<void> show(
    BuildContext context, {
    required String url,
    String title = ProfileStrings.viewDocumentTitle,
  }) {
    return Navigator.of(context).push<void>(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) => _DocumentImageViewerPage(url: url, title: title),
      ),
    );
  }
}

class _DocumentImageViewerPage extends StatefulWidget {
  const _DocumentImageViewerPage({
    required this.url,
    required this.title,
  });

  final String url;
  final String title;

  @override
  State<_DocumentImageViewerPage> createState() =>
      _DocumentImageViewerPageState();
}

class _DocumentImageViewerPageState extends State<_DocumentImageViewerPage> {
  int _reloadToken = 0;
  bool _failed = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.brandDeep,
      appBar: AppBar(
        backgroundColor: AppColors.brandDeep,
        foregroundColor: AppColors.onPrimary,
        title: Text(
          widget.title,
          style: AppTextStyles.titleMedium(color: AppColors.onPrimary),
        ),
      ),
      body: Center(
        child: InteractiveViewer(
          minScale: 1,
          maxScale: 5,
          child: _failed
              ? Padding(
                  padding: const EdgeInsets.all(AppDimensions.space24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        ProfileStrings.documentImageLoadFailed,
                        textAlign: TextAlign.center,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.onPrimary,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.space12),
                      TextButton(
                        onPressed: () {
                          setState(() {
                            _failed = false;
                            _reloadToken++;
                          });
                        },
                        child: Text(
                          ProfileStrings.retry,
                          style: AppTextStyles.buttonMedium(
                            color: AppColors.onPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                )
              : Image.network(
                  widget.url,
                  key: ValueKey(_reloadToken),
                  fit: BoxFit.contain,
                  loadingBuilder: (context, child, progress) {
                    if (progress == null) return child;
                    return const SizedBox(
                      width: 48,
                      height: 48,
                      child: CircularProgressIndicator(
                        color: AppColors.onPrimary,
                        strokeWidth: 2,
                      ),
                    );
                  },
                  errorBuilder: (_, _, _) {
                    WidgetsBinding.instance.addPostFrameCallback((_) {
                      if (mounted && !_failed) {
                        setState(() => _failed = true);
                      }
                    });
                    return const SizedBox.shrink();
                  },
                ),
        ),
      ),
    );
  }
}
