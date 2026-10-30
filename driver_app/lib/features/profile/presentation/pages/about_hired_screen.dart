import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:flutter/material.dart';

/// About HireD screen displaying platform details, missions, and app version.
class AboutHireDScreen extends StatelessWidget {
  const AboutHireDScreen({super.key});

  @override
  Widget build(BuildContext context) {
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
          ProfileStrings.aboutHired,
          style: AppTextStyles.titleMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
          vertical: AppDimensions.space20,
        ),
        children: [
          _buildBrandHeader(),
          const SizedBox(height: AppDimensions.space24),
          _buildMissionCard(),
          const SizedBox(height: AppDimensions.space16),
          _buildPillarCards(),
          const SizedBox(height: AppDimensions.space24),
          _buildLegalFooter(),
          const SizedBox(height: AppDimensions.space32),
        ],
      ),
    );
  }

  Widget _buildBrandHeader() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space20),
      alignment: Alignment.center,
      child: Column(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              color: AppColors.primary,
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: AppColors.primary.withValues(alpha: 0.25),
                  blurRadius: 16,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: const Icon(
              Icons.directions_car_filled_rounded,
              color: Colors.white,
              size: 40,
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          Text(
            'HireD',
            style: AppTextStyles.titleLarge(
              color: AppColors.primary,
              fontWeight: FontWeight.w800,
            ).copyWith(fontSize: 26),
          ),
          const SizedBox(height: 4),
          Text(
            'Driver Partner App',
            style: AppTextStyles.bodyMedium(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              ProfileStrings.aboutVersion,
              style: AppTextStyles.bodySmall(
                color: AppColors.primary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMissionCard() {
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
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Empowering Professional Drivers',
            style: AppTextStyles.bodyLarge(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'HireD connects verified professional drivers with corporate clients for dedicated logistics, scheduled intra-city transport, and urgent delivery operations. We provide fair earnings, prompt settlements, and responsive fleet support.',
            style: AppTextStyles.bodyMedium(
              color: AppColors.textSecondary,
            ).copyWith(height: 1.5),
          ),
        ],
      ),
    );
  }

  Widget _buildPillarCards() {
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
          _buildPillarTile(
            icon: Icons.security_rounded,
            title: 'Verified & Secure',
            description:
                'End-to-end trip monitoring, cryptographically verified OTP completions, and 24/7 dedicated driver assistance.',
          ),
          const Divider(height: 1, indent: 68, endIndent: 16),
          _buildPillarTile(
            icon: Icons.account_balance_wallet_outlined,
            title: 'Direct Bank Settlements',
            description:
                'Transparent payout calculations, immediate toll and expense reimbursements, and automated wallet transfers.',
          ),
          const Divider(height: 1, indent: 68, endIndent: 16),
          _buildPillarTile(
            icon: Icons.support_agent_rounded,
            title: 'Dedicated Support',
            description:
                'Round-the-clock priority assistance for active trips, emergency resolution, and fleet coordinator support.',
          ),
        ],
      ),
    );
  }

  Widget _buildPillarTile({
    required IconData icon,
    required String title,
    required String description,
  }) {
    return Padding(
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: const Color(0xFFF3E8FF),
              borderRadius: BorderRadius.circular(10),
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
                const SizedBox(height: 3),
                Text(
                  description,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ).copyWith(height: 1.4),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLegalFooter() {
    return Column(
      children: [
        Text(
          '© 2026 HireD Logistics Technologies Pvt. Ltd.',
          style: AppTextStyles.bodySmall(
            color: AppColors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          'All rights reserved • Made with pride in India',
          style: AppTextStyles.bodySmall(
            color: AppColors.textSecondary.withValues(alpha: 0.7),
          ),
        ),
      ],
    );
  }
}
