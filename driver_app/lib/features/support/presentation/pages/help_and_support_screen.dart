import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_circle_button.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/support/domain/entities/support_contact.dart';
import 'package:driver_app/features/support/presentation/content/support_strings.dart';
import 'package:driver_app/features/support/presentation/providers/support_contact_provider.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Help and support — one job: reach HireD. Primary action: Call.
class HelpAndSupportScreen extends ConsumerStatefulWidget {
  const HelpAndSupportScreen({super.key});

  @override
  ConsumerState<HelpAndSupportScreen> createState() =>
      _HelpAndSupportScreenState();
}

class _HelpAndSupportScreenState extends ConsumerState<HelpAndSupportScreen> {
  int? _expandedFaq;

  Future<void> _dialPhone(BuildContext context, String phone) async {
    final cleanPhone = phone.replaceAll(RegExp(r'\s+'), '');
    final uri = Uri.parse('tel:$cleanPhone');
    try {
      final launched =
          await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, SupportStrings.dialerError);
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, SupportStrings.dialerError);
      }
    }
  }

  Future<void> _openWhatsApp(BuildContext context, String phone) async {
    final digitsOnly = phone.replaceAll(RegExp(r'[^0-9]'), '');
    final uri = Uri.parse('https://wa.me/$digitsOnly');
    try {
      final launched =
          await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, SupportStrings.whatsappError);
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, SupportStrings.whatsappError);
      }
    }
  }

  Future<void> _sendEmail(BuildContext context, String email) async {
    final uri = Uri.parse('mailto:$email');
    try {
      final launched =
          await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, SupportStrings.emailError);
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, SupportStrings.emailError);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final contact = ref.watch(supportContactProvider);

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leadingWidth: 64,
        leading: Center(
          child: AppCircleButton(
            icon: Icons.chevron_left_rounded,
            tooltip: SupportStrings.backTooltip,
            onPressed: () => Navigator.of(context).pop(),
          ),
        ),
        title: Text(
          SupportStrings.title,
          style: AppTextStyles.titleSmall(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space16,
          AppDimensions.screenPaddingH,
          AppDimensions.space40,
        ),
        children: [
          _CallSupportCard(
            contact: contact,
            onCall: () => _dialPhone(context, contact.phone),
          ),
          const SizedBox(height: AppDimensions.space8),
          Row(
            children: [
              const Icon(
                Icons.access_time_outlined,
                size: AppDimensions.iconXs,
                color: AppColors.textSecondary,
              ),
              const SizedBox(width: AppDimensions.space8),
              Expanded(
                child: Text(
                  SupportStrings.supportHours,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space32),
          Text(
            SupportStrings.contactOverline,
            style: AppTextStyles.overline(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          AppSurfaceCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _ChannelTile(
                  icon: Icons.chat_bubble_outline_rounded,
                  title: SupportStrings.chatWhatsApp,
                  subtitle: contact.whatsapp,
                  onTap: () => _openWhatsApp(context, contact.whatsapp),
                ),
                const Divider(
                  height: 1,
                  color: AppColors.divider,
                  indent: 68,
                  endIndent: 16,
                ),
                _ChannelTile(
                  icon: Icons.mail_outline_rounded,
                  title: SupportStrings.emailUs,
                  subtitle: contact.email,
                  onTap: () => _sendEmail(context, contact.email),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppDimensions.space32),
          Text(
            SupportStrings.faqOverline,
            style: AppTextStyles.overline(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          AppSurfaceCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                for (var i = 0; i < _faqs.length; i++) ...[
                  if (i > 0)
                    const Divider(
                      height: 1,
                      color: AppColors.divider,
                      indent: 16,
                      endIndent: 16,
                    ),
                  _FaqAccordionRow(
                    question: _faqs[i].question,
                    answer: _faqs[i].answer,
                    expanded: _expandedFaq == i,
                    onTap: () {
                      setState(() {
                        _expandedFaq = _expandedFaq == i ? null : i;
                      });
                    },
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

const _faqs = [
  _FaqItem(SupportStrings.faqPayoutQ, SupportStrings.faqPayoutA),
  _FaqItem(SupportStrings.faqOtpQ, SupportStrings.faqOtpA),
  _FaqItem(SupportStrings.faqProblemQ, SupportStrings.faqProblemA),
  _FaqItem(SupportStrings.faqOfflineQ, SupportStrings.faqOfflineA),
  _FaqItem(SupportStrings.faqDocsQ, SupportStrings.faqDocsA),
];

class _CallSupportCard extends StatelessWidget {
  const _CallSupportCard({
    required this.contact,
    required this.onCall,
  });

  final SupportContact contact;
  final VoidCallback onCall;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AppStatusBadge(
            label: SupportStrings.urgentBadge,
            tone: AppStatusTone.warning,
            icon: Icons.priority_high_rounded,
          ),
          const SizedBox(height: AppDimensions.space12),
          Text(
            SupportStrings.urgentTitle,
            style: AppTextStyles.titleSmall(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            SupportStrings.urgentBody,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space16),
          AppButton(
            label: SupportStrings.callLabel(contact.phone),
            onPressed: onCall,
          ),
        ],
      ),
    );
  }
}

class _ChannelTile extends StatelessWidget {
  const _ChannelTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints:
            const BoxConstraints(minHeight: AppDimensions.minTouchTarget),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
            vertical: AppDimensions.space12,
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.surfaceAlt,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                ),
                child: Icon(
                  icon,
                  color: AppColors.textSecondary,
                  size: AppDimensions.iconSm,
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space4),
                    Text(
                      subtitle,
                      style: AppTextStyles.dataMono(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                color: AppColors.textMuted,
                size: AppDimensions.iconSm,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FaqAccordionRow extends StatelessWidget {
  const _FaqAccordionRow({
    required this.question,
    required this.answer,
    required this.expanded,
    required this.onTap,
  });

  final String question;
  final String answer;
  final bool expanded;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 56),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      question,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  AnimatedRotation(
                    turns: expanded ? 0.5 : 0,
                    duration: const Duration(milliseconds: 200),
                    child: const Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: AppColors.textSecondary,
                      size: AppDimensions.iconMd,
                    ),
                  ),
                ],
              ),
            ),
            if (expanded) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: AppDimensions.space16),
                child: Text(
                  answer,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _FaqItem {
  const _FaqItem(this.question, this.answer);
  final String question;
  final String answer;
}
