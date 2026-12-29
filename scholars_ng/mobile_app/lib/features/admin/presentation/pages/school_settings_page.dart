import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import 'staff_management_page.dart';
import 'subscription_billing_page.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class SchoolSettingsPage extends StatefulWidget {
  const SchoolSettingsPage({super.key});

  @override
  State<SchoolSettingsPage> createState() => _SchoolSettingsPageState();
}

class _SchoolSettingsPageState extends State<SchoolSettingsPage> {
  bool _loading = false;
  Map<String, dynamic> _tenant = const {};
  Map<String, dynamic> _subscription = const {};

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated &&
        SessionContext.instance.tenantId.isNotEmpty) {
      _loadSettings();
    }
  }

  Future<void> _loadSettings() async {
    final tenantId = SessionContext.instance.tenantId;
    if (tenantId.isEmpty || !mounted) return;
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        SuiteServices.instance.users
            .getTenant(tenantId)
            .catchError((_) => <String, dynamic>{}),
        SuiteServices.instance.users
            .getTenantSubscription(tenantId)
            .catchError((_) => <String, dynamic>{}),
      ]);
      if (!mounted) return;
      setState(() {
        _tenant = results[0];
        _subscription = results[1];
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showDetailSheet(String title, String detail) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              detail,
              style: const TextStyle(
                fontSize: 13.5,
                color: AppColors.textSecondary,
                height: 1.45,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final schoolName = (_tenant['name'] ??
            (SessionContext.instance.tenantSlug.isNotEmpty
                ? SessionContext.instance.tenantSlug
                : 'ResultsPro Institution'))
        .toString();
    final customDomain =
        (_tenant['custom_domain'] ?? _tenant['domain'] ?? 'Configured via Portal')
            .toString();
    final planName =
        (_subscription['plan_name'] ?? _subscription['tier'] ?? 'Enterprise')
            .toString();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'School Settings',
      ),
      body: RefreshIndicator(
        onRefresh: _loadSettings,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(24),
          children: [
            if (_loading) const LinearProgressIndicator(),
            _buildSettingsTile(
              'School Branding',
              schoolName,
              Icons.palette_outlined,
              onTap: () => _showDetailSheet(
                'School Branding',
                'Active school: $schoolName. Update logo and colors from your CampusOS Web Portal.',
              ),
            ),
            _buildSettingsTile(
              'Domain & Website',
              customDomain,
              Icons.language_outlined,
              onTap: () => _showDetailSheet(
                'Domain & Website',
                'Portal domain: $customDomain',
              ),
            ),
            _buildSettingsTile(
              'Permissions & Roles',
              'Manage faculty and admin access',
              Icons.security_outlined,
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const StaffManagementPage()),
              ),
            ),
            _buildSettingsTile(
              'Subscription & Modules',
              'Plan: $planName',
              Icons.layers_outlined,
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const SubscriptionBillingPage(),
                ),
              ),
            ),
            _buildSettingsTile(
              'Data Export & Backup',
              'CampusOS encrypted backups',
              Icons.backup_outlined,
              onTap: () => _showDetailSheet(
                'Data Export & Backup',
                'Automated daily backups are enabled for $schoolName.',
              ),
            ),
            const SizedBox(height: 32),
            Center(
              child: Text(
                'ResultsPro Mobile ($planName)',
                style: TextStyle(
                  color: AppColors.darkBlue.withValues(alpha: 0.35),
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSettingsTile(
    String title,
    String subtitle,
    IconData icon, {
    VoidCallback? onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(24),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 15,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.skyBlue.withValues(alpha: 0.1),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: AppColors.skyBlue),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withValues(alpha: 0.5),
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.arrow_forward_ios_rounded,
                  size: 14, color: Colors.grey),
            ],
          ),
        ),
      ),
    );
  }
}
