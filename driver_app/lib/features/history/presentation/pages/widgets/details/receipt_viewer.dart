import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Full-screen receipt image dialog with pinch zoom and retry.
class ReceiptViewer {
  ReceiptViewer._();

  static Future<void> show(BuildContext context, String url) {
    return showDialog<void>(
      context: context,
      barrierColor: AppColors.overlayScrim,
      builder: (context) => _ReceiptViewerDialog(url: url),
    );
  }
}

class _ReceiptViewerDialog extends StatefulWidget {
  const _ReceiptViewerDialog({required this.url});

  final String url;

  @override
  State<_ReceiptViewerDialog> createState() => _ReceiptViewerDialogState();
}

class _ReceiptViewerDialogState extends State<_ReceiptViewerDialog> {
  int _reloadToken = 0;
  bool _failed = false;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: Stack(
        children: [
          Center(
            child: InteractiveViewer(
              minScale: 1,
              maxScale: 4,
              child: _failed
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          HistoryStrings.receiptLoadError,
                          style: AppTextStyles.bodyMedium(
                            color: AppColors.onPrimary,
                          ),
                        ),
                        TextButton(
                          onPressed: () {
                            setState(() {
                              _failed = false;
                              _reloadToken++;
                            });
                          },
                          child: Text(
                            HistoryStrings.receiptRetry,
                            style: AppTextStyles.buttonMedium(
                              color: AppColors.onPrimary,
                            ),
                          ),
                        ),
                      ],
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
                      errorBuilder: (context, error, stackTrace) {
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
          Positioned(
            top: MediaQuery.paddingOf(context).top + AppDimensions.space8,
            right: AppDimensions.space16,
            child: IconButton(
              onPressed: () => Navigator.of(context).pop(),
              icon: const Icon(Icons.close, color: AppColors.onPrimary, size: 24),
              constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
            ),
          ),
        ],
      ),
    );
  }
}
