import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../auth/presentation/pages/join_school_page.dart';
import '../../../auth/presentation/pages/school_onboarding_page.dart';
import 'dashboard_helpers.dart';
import 'pulse_metric_card.dart';
import 'semi_circle_gauge.dart';
import 'specialist_hub_shell.dart';

class AgentHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;

  const AgentHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
  });

  @override
  State<AgentHomeView> createState() => _AgentHomeViewState();
}

class _AgentHomeViewState extends State<AgentHomeView> {
  bool _loading = true;
  Map<String, dynamic> _dashboard = const {};
  List<Map<String, dynamic>> _portfolio = const [];
  Map<String, dynamic> _commissions = const {};

  @override
  void initState() {
    super.initState();
    _loadAgentData();
  }

  Future<void> _loadAgentData() async {
    if (!mounted) return;
    setState(() => _loading = true);

    final users = SuiteServices.instance.users;
    final agentId = SessionContext.instance.userId;

    final results = await Future.wait([
      users.getAgentDashboard().catchError((_) => <String, dynamic>{}),
      if (agentId.isNotEmpty)
        users.getAgentPortfolio(agentId).catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (agentId.isNotEmpty)
        users.getAgentCommissions(agentId).catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
    ]);

    if (!mounted) return;
    setState(() {
      _dashboard = results[0];
      _portfolio = extractMapList(results[1], ['data', 'tenants', 'portfolio']);
      _commissions = results[2];
      _loading = false;
    });
  }

  String get _referralSlug {
    final s = (_dashboard['referral_slug'] ??
            _commissions['referral_slug'] ??
            SessionContext.instance.tenantSlug)
        .toString()
        .trim();
    return s.isNotEmpty ? s : 'partner';
  }

  String get _referralUrl => 'https://resultspro.ng/ref/$_referralSlug';

  Future<void> _copyReferralLink() async {
    await Clipboard.setData(ClipboardData(text: _referralUrl));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Copied referral link: $_referralUrl')),
    );
  }

  void _openPayoutSheet() {
    final amountCtrl = TextEditingController();
    bool submitting = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            24,
            20,
            24,
            MediaQuery.of(ctx).viewInsets.bottom + 28,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Request Commission Payout',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: amountCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Amount (NGN)',
                  prefixText: '₦ ',
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: submitting
                      ? null
                      : () async {
                          final amount = double.tryParse(amountCtrl.text.trim()) ?? 0;
                          if (amount <= 0) return;
                          setModalState(() => submitting = true);
                          try {
                            await SuiteServices.instance.users.requestAgentPayout(
                              SessionContext.instance.userId,
                              {
                                'agent_id': SessionContext.instance.userId,
                                'amount': amount,
                              },
                            );
                            if (!ctx.mounted) return;
                            final messenger = ScaffoldMessenger.of(ctx);
                            Navigator.pop(ctx);
                            messenger.showSnackBar(
                              const SnackBar(
                                content: Text('Payout request submitted.'),
                              ),
                            );
                            _loadAgentData();
                          } catch (e) {
                            setModalState(() => submitting = false);
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(content: Text('Payout failed: $e')),
                            );
                          }
                        },
                  child: Text(submitting ? 'Submitting...' : 'Submit Payout Request'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openUpdateSlugSheet() {
    final slugCtrl = TextEditingController(text: _referralSlug);
    bool saving = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            24,
            20,
            24,
            MediaQuery.of(ctx).viewInsets.bottom + 28,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Customize Referral Slug',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: slugCtrl,
                decoration: const InputDecoration(
                  labelText: 'Referral Slug',
                  prefixText: 'resultspro.ng/ref/',
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: saving
                      ? null
                      : () async {
                          final slug = slugCtrl.text.trim();
                          if (slug.isEmpty) return;
                          setModalState(() => saving = true);
                          try {
                            await SuiteServices.instance.users
                                .updateAgentReferralSlug(slug);
                            if (!ctx.mounted) return;
                            final messenger = ScaffoldMessenger.of(ctx);
                            Navigator.pop(ctx);
                            messenger.showSnackBar(
                              const SnackBar(
                                content: Text('Referral slug updated.'),
                              ),
                            );
                            _loadAgentData();
                          } catch (e) {
                            setModalState(() => saving = false);
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(content: Text('Update failed: $e')),
                            );
                          }
                        },
                  child: Text(saving ? 'Saving...' : 'Save Referral Slug'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    switch (widget.activeTabIndex) {
      case 1:
        return _buildSchoolsTab(context);
      case 2:
        return _buildLedgerTab(context);
      case 3:
        return _buildReferralTab(context);
      case 4:
        return _buildOnboardTab(context);
      case 0:
      default:
        return _buildPulseTab(context);
    }
  }

  Widget _buildPulseTab(BuildContext context) {
    final totalEarned = asDouble(_dashboard['total_earned']);
    final unpaid = asDouble(_dashboard['unpaid_earnings']);
    final activeSchools =
        asInt(_dashboard['active_schools'], _portfolio.length);
    final cardsSold = asInt(_dashboard['total_cards_sold']);
    final progressPct =
        asDouble(_dashboard['progress_percent']).clamp(0.0, 100.0);
    final leads = extractMapList(_dashboard, ['leads']);
    final activities = extractMapList(_dashboard, ['activities']);

    return RefreshIndicator(
      onRefresh: _loadAgentData,
      color: const Color(0xFF146EF5),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            MotionRise(
              yOffset: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Field Agent Hub',
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Track school onboarding, scratch card volume, and earned commissions.',
                    style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => const SchoolOnboardingPage(),
                          ),
                        ),
                        icon: const Icon(Icons.add_business_outlined, size: 16),
                        label: const Text('Onboard School'),
                      ),
                      OutlinedButton.icon(
                        onPressed: _copyReferralLink,
                        icon: const Icon(Icons.link_rounded, size: 16),
                        label: const Text('Copy Referral Link'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (_loading && _dashboard.isEmpty) ...[
              const SizedBox(height: 12),
              const LinearProgressIndicator(),
            ],
            const SizedBox(height: 18),
            PulseMetricGrid(
              items: [
                PulseMetricItem(
                  title: 'Total Earned',
                  value: formatCompactNumber(totalEarned, prefix: '₦'),
                  badge: 'Partner',
                  subtitle: 'Lifetime commissions',
                  icon: Icons.account_balance_wallet_outlined,
                  isPrimaryGradient: true,
                  onTap: () => widget.onSelectTab(2),
                ),
                PulseMetricItem(
                  title: 'Available Payout',
                  value: formatCompactNumber(unpaid, prefix: '₦'),
                  subtitle: 'Ready to withdraw',
                  icon: Icons.payments_outlined,
                  accentColor: const Color(0xFF146EF5),
                  onTap: _openPayoutSheet,
                ),
                PulseMetricItem(
                  title: 'Active Schools',
                  value: '$activeSchools',
                  subtitle: 'Referred tenants',
                  icon: Icons.school_outlined,
                  accentColor: const Color(0xFF7C3AED),
                  onTap: () => widget.onSelectTab(1),
                ),
                PulseMetricItem(
                  title: 'Cards Sold',
                  value: formatCompactNumber(cardsSold),
                  subtitle: 'Scratch card pins',
                  icon: Icons.confirmation_number_outlined,
                  accentColor: AppColors.success,
                  onTap: () => widget.onSelectTab(2),
                ),
              ],
            ),
            const SizedBox(height: 16),
            SemiCircleGauge(
              title: 'Monthly Target',
              percentage: progressPct,
              inProgressPercentage: 100,
              centerSubtitle: 'Target Achieved',
              completedLabel: 'Earned',
              inProgressLabel: 'Target',
              pendingLabel: 'Remaining',
            ),
            const SizedBox(height: 16),
            _sectionCard(
              title: 'Pending School Leads',
              emptyMessage: 'No pending school verifications right now.',
              children: leads
                  .map(
                    (l) => _rowTile(
                      (l['name'] ?? 'School Lead').toString(),
                      'Status: ${l['status'] ?? 'PENDING'}',
                      Icons.pending_actions_outlined,
                    ),
                  )
                  .toList(),
            ),
            const SizedBox(height: 16),
            _sectionCard(
              title: 'Recent Activity',
              emptyMessage: 'No recent agent activity logged.',
              children: activities
                  .map(
                    (a) => _rowTile(
                      (a['title'] ?? 'Activity').toString(),
                      (a['description'] ?? a['created_at'] ?? '').toString(),
                      Icons.bolt_outlined,
                    ),
                  )
                  .toList(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSchoolsTab(BuildContext context) {
    return SpecialistHubShell(
      badge: 'Partner Portfolio',
      title: 'Referred Schools',
      subtitle: 'Monitor onboarding, verification, and active plans.',
      desktopIcon: DesktopIconName.academicCap,
      accentColor: const Color(0xFF146EF5),
      tabs: [
        SpecialistSubtab(
          id: 'all',
          label: 'All Schools',
          icon: Icons.school_outlined,
          child: RefreshIndicator(
            onRefresh: _loadAgentData,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
              children: [
                if (_portfolio.isEmpty)
                  _sectionCard(
                    title: 'School Portfolio',
                    emptyMessage:
                        'No referred schools yet. Tap Onboard School to register your first institution.',
                    children: const [],
                  )
                else
                  ..._portfolio.map(
                    (t) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: AppColors.borderLight),
                        ),
                        child: Row(
                          children: [
                            const CircleAvatar(
                              backgroundColor: Color(0xFFEFF6FF),
                              child: Icon(
                                Icons.school_outlined,
                                color: Color(0xFF146EF5),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    (t['name'] ?? 'School').toString(),
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    '${t['slug'] ?? ''}.scholars.ng · ${t['subscription_tier'] ?? 'Standard'}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEFF6FF),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                (t['status'] ?? 'ACTIVE').toString(),
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF146EF5),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildLedgerTab(BuildContext context) {
    final rate = _commissions['default_rate'] ?? 10;
    final bank = (_commissions['bank_name'] ?? 'Not configured').toString();
    final accNum = (_commissions['account_number'] ?? '--').toString();

    return SpecialistHubShell(
      badge: 'Commissions',
      title: 'Earnings & Payouts',
      subtitle: 'Review your commission rate, bank account, and payouts.',
      desktopIcon: DesktopIconName.chartPie,
      accentColor: const Color(0xFF059669),
      tabs: [
        SpecialistSubtab(
          id: 'ledger',
          label: 'Commission Setup',
          icon: Icons.account_balance_wallet_outlined,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
            children: [
              _sectionCard(
                title: 'Payout Profile',
                emptyMessage: '',
                children: [
                  _rowTile('Commission Rate', '$rate% per settlement', Icons.percent_rounded),
                  _rowTile('Bank Account', '$bank · $accNum', Icons.account_balance_outlined),
                ],
              ),
              const SizedBox(height: 14),
              SizedBox(
                height: 50,
                child: ElevatedButton.icon(
                  onPressed: _openPayoutSheet,
                  icon: const Icon(Icons.payments_outlined, size: 18),
                  label: const Text('Request Payout'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildReferralTab(BuildContext context) {
    return SpecialistHubShell(
      badge: 'Growth',
      title: 'Referral Link',
      subtitle: 'Share your unique ResultsPro partner URL with school proprietors.',
      desktopIcon: DesktopIconName.userGroup,
      accentColor: const Color(0xFF7C3AED),
      tabs: [
        SpecialistSubtab(
          id: 'link',
          label: 'Partner Link',
          icon: Icons.link_rounded,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Your Referral URL',
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _referralUrl,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF146EF5),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(
                          child: ElevatedButton.icon(
                            onPressed: _copyReferralLink,
                            icon: const Icon(Icons.copy_rounded, size: 16),
                            label: const Text('Copy Link'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: _openUpdateSlugSheet,
                            icon: const Icon(Icons.edit_outlined, size: 16),
                            label: const Text('Edit Slug'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildOnboardTab(BuildContext context) {
    return SpecialistHubShell(
      badge: 'Onboarding',
      title: 'Field Onboarding Toolkit',
      subtitle: 'Register a new school workspace or join an existing campus.',
      desktopIcon: DesktopIconName.puzzlePiece,
      accentColor: const Color(0xFFF59E0B),
      tabs: [
        SpecialistSubtab(
          id: 'tools',
          label: 'Actions',
          icon: Icons.rocket_launch_outlined,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
            children: [
              _actionCard(
                context,
                'Create New School Workspace',
                'Launch the 3-step CampusOS provisioning wizard.',
                Icons.add_business_outlined,
                () => Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const SchoolOnboardingPage(),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              _actionCard(
                context,
                'Join Existing School',
                'Connect a user or staff member using a school invite code.',
                Icons.domain_verification_outlined,
                () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const JoinSchoolPage()),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _actionCard(
    BuildContext context,
    String title,
    String subtitle,
    IconData icon,
    VoidCallback onTap,
  ) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Row(
          children: [
            CircleAvatar(
              backgroundColor: const Color(0xFFEFF6FF),
              child: Icon(icon, color: const Color(0xFF146EF5)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded, size: 14),
          ],
        ),
      ),
    );
  }

  Widget _sectionCard({
    required String title,
    required String emptyMessage,
    required List<Widget> children,
  }) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          if (children.isEmpty)
            Text(
              emptyMessage,
              style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
            )
          else
            ...children,
        ],
      ),
    );
  }

  Widget _rowTile(String title, String subtitle, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          CircleAvatar(
            radius: 16,
            backgroundColor: const Color(0xFFEFF6FF),
            child: Icon(icon, size: 16, color: const Color(0xFF146EF5)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                Text(subtitle, style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
