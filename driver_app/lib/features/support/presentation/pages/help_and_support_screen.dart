import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/support/domain/entities/support_contact.dart';
import 'package:driver_app/features/support/presentation/providers/support_contact_provider.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Help and Support screen offering direct contact channels and FAQ accordions.
class HelpAndSupportScreen extends ConsumerStatefulWidget {
  const HelpAndSupportScreen({super.key});

  @override
  ConsumerState<HelpAndSupportScreen> createState() => _HelpAndSupportScreenState();
}

class _HelpAndSupportScreenState extends ConsumerState<HelpAndSupportScreen> {
  final Set<int> _expandedFaqIndices = {};

  Future<void> _dialPhone(BuildContext context, String phone) async {
    final cleanPhone = phone.replaceAll(RegExp(r'\s+'), '');
    final uri = Uri.parse('tel:$cleanPhone');
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, 'Could not open phone dialer');
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, 'Could not open phone dialer');
      }
    }
  }

  Future<void> _openWhatsApp(BuildContext context, String phone) async {
    final digitsOnly = phone.replaceAll(RegExp(r'[^0-9]'), '');
    final uri = Uri.parse('https://wa.me/$digitsOnly');
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, 'Could not open WhatsApp');
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, 'Could not open WhatsApp');
      }
    }
  }

  Future<void> _sendEmail(BuildContext context, String email) async {
    final uri = Uri.parse('mailto:$email');
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        AppSnackBar.error(context, 'Could not open email app');
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, 'Could not open email app');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final contact = ref.watch(supportContactProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surfaceCard,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          color: AppColors.textPrimary,
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text(
          'Help And Support',
          style: AppTextStyles.titleMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
          vertical: AppDimensions.space16,
        ),
        children: [
          RepaintBoundary(child: _buildUrgentBanner(contact)),
          const SizedBox(height: AppDimensions.space24),
          _buildSectionHeader('CONTACT US'),
          const SizedBox(height: AppDimensions.space8),
          RepaintBoundary(child: _buildContactCards(contact)),
          const SizedBox(height: AppDimensions.space12),
          _buildSupportHoursNote(),
          const SizedBox(height: AppDimensions.space24),
          _buildSectionHeader('FREQUENTLY ASKED'),
          const SizedBox(height: AppDimensions.space8),
          _buildFaqSection(),
          const SizedBox(height: AppDimensions.space32),
        ],
      ),
    );
  }

  Widget _buildUrgentBanner(SupportContact contact) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFFFDE8E8),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF8D7DA)),
      ),
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: const BoxDecoration(
                  color: Color(0xFFC62828),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.phone,
                  color: Colors.white,
                  size: 22,
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'On a trip and need urgent help?',
                      style: AppTextStyles.bodyLarge(
                        color: const Color(0xFF991B1B),
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Call HireD support right away.',
                      style: AppTextStyles.bodySmall(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          SizedBox(
            width: double.infinity,
            height: 48,
            child: FilledButton.icon(
              onPressed: () => _dialPhone(context, contact.phone),
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFFB71C1C),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                elevation: 0,
              ),
              icon: const Icon(Icons.call, size: 18),
              label: Text(
                'Call ${contact.phone}',
                style: AppTextStyles.bodyMedium(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Text(
      title,
      style: AppTextStyles.bodySmall(
        color: AppColors.textSecondary,
        fontWeight: FontWeight.w700,
      ).copyWith(letterSpacing: 0.8),
    );
  }

  Widget _buildContactCards(SupportContact contact) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          _buildContactTile(
            icon: Icons.call,
            title: 'Call support',
            subtitle: contact.phone,
            onTap: () => _dialPhone(context, contact.phone),
          ),
          const Divider(height: 1, indent: 68, endIndent: 16),
          _buildContactTile(
            icon: Icons.chat_bubble_rounded,
            title: 'Chat on WhatsApp',
            subtitle: contact.whatsapp,
            onTap: () => _openWhatsApp(context, contact.whatsapp),
          ),
          const Divider(height: 1, indent: 68, endIndent: 16),
          _buildContactTile(
            icon: Icons.mail_rounded,
            title: 'Email us',
            subtitle: contact.email,
            onTap: () => _sendEmail(context, contact.email),
          ),
        ],
      ),
    );
  }

  Widget _buildContactTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space16,
          vertical: AppDimensions.space12,
        ),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: const Color(0xFFF3E8FF),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                icon,
                color: const Color(0xFF7E22CE),
                size: 20,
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
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(
              Icons.chevron_right_rounded,
              color: AppColors.textSecondary,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSupportHoursNote() {
    return Row(
      children: [
        const Icon(
          Icons.access_time_rounded,
          size: 16,
          color: AppColors.textSecondary,
        ),
        const SizedBox(width: 6),
        Text(
          'Support hours: daily, 6:00 AM to 10:00 PM',
          style: AppTextStyles.bodySmall(
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }

  Widget _buildFaqSection() {
    final faqs = _getFaqs();

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: ListView.separated(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: faqs.length,
        separatorBuilder: (_, _) => const Divider(height: 1, indent: 16, endIndent: 16),
        itemBuilder: (context, index) {
          final faq = faqs[index];
          final isExpanded = _expandedFaqIndices.contains(index);

          return InkWell(
            onTap: () {
              setState(() {
                if (isExpanded) {
                  _expandedFaqIndices.remove(index);
                } else {
                  _expandedFaqIndices.add(index);
                }
              });
            },
            borderRadius: BorderRadius.circular(16),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
                vertical: AppDimensions.space16,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          faq.question,
                          style: AppTextStyles.bodyMedium(
                            color: AppColors.textPrimary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      AnimatedRotation(
                        turns: isExpanded ? 0.5 : 0.0,
                        duration: const Duration(milliseconds: 200),
                        child: const Icon(
                          Icons.keyboard_arrow_down_rounded,
                          color: AppColors.textSecondary,
                          size: 22,
                        ),
                      ),
                    ],
                  ),
                  if (isExpanded) ...[
                    const SizedBox(height: AppDimensions.space10),
                    Text(
                      faq.answer,
                      style: AppTextStyles.bodySmall(
                        color: AppColors.textSecondary,
                      ).copyWith(height: 1.4),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  List<_FaqItem> _getFaqs() {
    return const [
      _FaqItem(
        question: 'How is my payout calculated?',
        answer:
            'Your earnings are calculated based on your completed trips, standard base rates, and approved travel expenses. Monthly or periodic earnings are credited directly to your registered bank account according to the payout schedule.',
      ),
      _FaqItem(
        question: 'What if the customer will not share the OTP?',
        answer:
            'The 6-digit drop-off OTP is mandatory to verify delivery and complete the trip. If the customer cannot locate their OTP or refuses to provide it, verify receipt details or call HireD support right away before departing.',
      ),
      _FaqItem(
        question: 'How do I raise a concern about a trip?',
        answer:
            'You can report pre-trip issues (such as vehicle trouble or schedule conflicts) directly from the trip card, or report emergency concerns during an ongoing trip using the emergency reporting option on the trip details screen.',
      ),
      _FaqItem(
        question: 'How do I mark days I cannot work?',
        answer:
            'Use the Online/Offline toggle at the top of your profile screen to control your immediate availability, or notify your fleet coordinator in advance regarding planned leave or scheduled rest days.',
      ),
      _FaqItem(
        question: 'How do I update my documents?',
        answer:
            'Go to Profile > Documents. Select the document you wish to update, upload clear photos of the front and back sides, and submit it for admin verification.',
      ),
    ];
  }
}

class _FaqItem {
  const _FaqItem({required this.question, required this.answer});
  final String question;
  final String answer;
}
