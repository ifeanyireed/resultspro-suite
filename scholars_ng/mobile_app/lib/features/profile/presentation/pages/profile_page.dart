import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/notifications/push_notification_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../../core/widgets/user_avatar.dart';
import '../../../auth/presentation/pages/join_school_page.dart';
import '../../../auth/presentation/pages/login_page.dart';
import '../../../auth/presentation/pages/school_onboarding_page.dart';
import '../../../home/presentation/pages/dashboard_page.dart';

enum _AccountTab {
  profile('Profile', Icons.person_outline_rounded),
  security('Security', Icons.shield_outlined),
  subscriptions('Subscriptions', Icons.layers_outlined),
  payments('Payments', Icons.credit_card_rounded);

  final String label;
  final IconData icon;
  const _AccountTab(this.label, this.icon);
}

class ProfilePage extends StatefulWidget {
  final String role;
  final UsersService? usersService;

  const ProfilePage({
    super.key,
    this.role = 'Student',
    this.usersService,
  });

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  UsersService get _users => widget.usersService ?? SuiteServices.instance.users;

  _AccountTab _activeTab = _AccountTab.profile;
  bool _loading = false;
  String? _bannerMessage;
  bool _bannerIsError = false;

  // Hydrated account overview state
  String _loadedName = '';
  String _email = '';
  String _avatarUrl = '';
  String? _referralCode;
  String? _referralSlug;
  bool _mfaEnabled = false;
  int _coinBalance = 0;

  List<Map<String, dynamic>> _workspaces = const [];
  List<Map<String, dynamic>> _subscriptions = const [];
  List<Map<String, dynamic>> _payments = const [];
  Map<String, dynamic> _wallet = const {};

  // Profile form controllers
  final _fullNameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String _sex = '';
  final _dobCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  bool _savingProfile = false;

  // Email change
  final _newEmailCtrl = TextEditingController();
  bool _savingEmail = false;

  // MFA state
  String? _mfaSecret;
  String? _mfaOtpAuthUrl;
  final _mfaVerifyCtrl = TextEditingController();
  final _mfaDisableCtrl = TextEditingController();
  bool _mfaBusy = false;

  // Password change
  final _oldPasswordCtrl = TextEditingController();
  final _newPasswordCtrl = TextEditingController();
  final _confirmPasswordCtrl = TextEditingController();
  bool _savingPassword = false;

  @override
  void initState() {
    super.initState();
    _loadedName = SessionContext.instance.fullName;
    _email = SessionContext.instance.email;
    _avatarUrl = SessionContext.instance.avatarUrl;
    _fullNameCtrl.text = _loadedName;
    if (SessionContext.instance.isAuthenticated || widget.usersService != null) {
      _loadOverview();
    }
  }

  @override
  void dispose() {
    _fullNameCtrl.dispose();
    _phoneCtrl.dispose();
    _dobCtrl.dispose();
    _addressCtrl.dispose();
    _newEmailCtrl.dispose();
    _mfaVerifyCtrl.dispose();
    _mfaDisableCtrl.dispose();
    _oldPasswordCtrl.dispose();
    _newPasswordCtrl.dispose();
    _confirmPasswordCtrl.dispose();
    super.dispose();
  }

  String get role => widget.role;

  void _showBanner(String message, {bool isError = false}) {
    if (!mounted) return;
    setState(() {
      _bannerMessage = message;
      _bannerIsError = isError;
    });
  }

  Future<void> _loadOverview() async {
    setState(() => _loading = true);
    try {
      final resp = await _users.getAccountOverview();
      final profile = resp['profile'] is Map
          ? Map<String, dynamic>.from(resp['profile'] as Map)
          : const <String, dynamic>{};

      if (profile.isNotEmpty) {
        final name = (profile['full_name'] ?? profile['name'] ?? '').toString();
        final email = (profile['email'] ?? '').toString();
        final avatar = (profile['avatar_url'] ?? '').toString();
        final phone = (profile['phone'] ?? '').toString();
        final rawSex = (profile['sex'] ?? '').toString();
        final rawDob = (profile['date_of_birth'] ?? '').toString();
        final dob = rawDob.length >= 10 ? rawDob.substring(0, 10) : rawDob;
        final address = (profile['address'] ?? '').toString();
        final refCode = (profile['referral_code'] ?? '').toString().trim();
        final refSlug = (profile['referral_slug'] ?? '').toString().trim();
        final mfa = profile['mfa_enabled'] == true;
        final coins = (profile['coin_balance'] as num?)?.toInt() ?? 0;

        if (!mounted) return;
        setState(() {
          if (name.isNotEmpty) {
            _loadedName = name;
            _fullNameCtrl.text = name;
          }
          if (email.isNotEmpty) _email = email;
          _avatarUrl = avatar;
          _phoneCtrl.text = phone;
          _sex = const ['', 'Male', 'Female', 'Other'].contains(rawSex)
              ? rawSex
              : '';
          _dobCtrl.text = dob;
          _addressCtrl.text = address;
          if (refCode.isNotEmpty) _referralCode = refCode;
          if (refSlug.isNotEmpty) _referralSlug = refSlug;
          _mfaEnabled = mfa;
          _coinBalance = coins;
          _workspaces = _asMapList(resp['workspaces']);
          _subscriptions = _asMapList(resp['subscriptions']);
          _payments = _asMapList(resp['payments']);
          _wallet = resp['wallet'] is Map
              ? Map<String, dynamic>.from(resp['wallet'] as Map)
              : const {};
        });

        SessionContext.instance.updateSession(
          fullName: name.isNotEmpty ? name : null,
          email: email.isNotEmpty ? email : null,
          avatarUrl: avatar,
        );
        return;
      }
    } catch (_) {
      // Fall back to legacy profile endpoint when overview is unavailable.
      if (SessionContext.instance.userId.isNotEmpty) {
        try {
          final resp =
              await _users.getProfile(SessionContext.instance.userId);
          final name = (resp['full_name'] ?? resp['name'] ?? '').toString();
          final refCode = (resp['referral_code'] ?? '').toString().trim();
          final refSlug = (resp['referral_slug'] ?? '').toString().trim();
          final avatar = (resp['avatar_url'] ?? '').toString();
          if (mounted) {
            setState(() {
              if (name.isNotEmpty) {
                _loadedName = name;
                _fullNameCtrl.text = name;
              }
              if (refCode.isNotEmpty) _referralCode = refCode;
              if (refSlug.isNotEmpty) _referralSlug = refSlug;
              if (avatar.isNotEmpty) _avatarUrl = avatar;
            });
          }
        } catch (_) {}
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<Map<String, dynamic>> _asMapList(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  String _formatNairaFromKobo(num? kobo) {
    final naira = (kobo ?? 0) / 100.0;
    return '₦${naira.toStringAsFixed(2)}';
  }

  String _formatNaira(num? naira) {
    return '₦${(naira ?? 0).toStringAsFixed(2)}';
  }

  Future<void> _selectCharacterAvatar(String url) async {
    setState(() => _avatarUrl = url);
    SessionContext.instance.updateSession(avatarUrl: url);
    try {
      await _users.updateAccountProfile({'avatar_url': url});
      _showBanner('Profile avatar updated.');
      await _loadOverview();
    } catch (e) {
      _showBanner('Avatar updated locally (sync error: $e)', isError: true);
    }
  }

  void _showAvatarPicker() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Choose Character Avatar',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 320,
                child: GridView.builder(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 4,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                  ),
                  itemCount: kDefaultCharacterAvatarUrls.length,
                  itemBuilder: (context, idx) {
                    final url = kDefaultCharacterAvatarUrls[idx];
                    final isSelected = _avatarUrl == url;
                    return InkWell(
                      onTap: () {
                        Navigator.pop(ctx);
                        _selectCharacterAvatar(url);
                      },
                      borderRadius: BorderRadius.circular(18),
                      child: Container(
                        padding: const EdgeInsets.all(3),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(
                            color: isSelected
                                ? AppColors.skyBlue
                                : Colors.grey.shade200,
                            width: isSelected ? 2.5 : 1,
                          ),
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: Image.asset(
                            'assets/avatars/character${idx + 1}.jpg',
                            fit: BoxFit.cover,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    DateTime initial = DateTime(now.year - 16, 1, 1);
    final parsed = DateTime.tryParse(_dobCtrl.text.trim());
    if (parsed != null) initial = parsed;

    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1940),
      lastDate: now,
    );
    if (picked != null && mounted) {
      final mm = picked.month.toString().padLeft(2, '0');
      final dd = picked.day.toString().padLeft(2, '0');
      setState(() {
        _dobCtrl.text = '${picked.year}-$mm-$dd';
      });
    }
  }

  Future<void> _handleSaveProfile() async {
    setState(() => _savingProfile = true);
    try {
      await _users.updateAccountProfile({
        'full_name': _fullNameCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        'sex': _sex,
        'date_of_birth': _dobCtrl.text.trim(),
        'address': _addressCtrl.text.trim(),
        if (_avatarUrl.isNotEmpty) 'avatar_url': _avatarUrl,
      });
      SessionContext.instance.updateSession(
        fullName: _fullNameCtrl.text.trim(),
        avatarUrl: _avatarUrl,
      );
      _showBanner('Profile updated across your ResultsPRO & Scholars.ng account.');
      await _loadOverview();
    } catch (e) {
      _showBanner('Failed to update profile: $e', isError: true);
    } finally {
      if (mounted) setState(() => _savingProfile = false);
    }
  }

  Future<void> _handleChangeEmail() async {
    final next = _newEmailCtrl.text.trim();
    if (next.isEmpty) return;
    setState(() => _savingEmail = true);
    try {
      final res = await _users.changeEmail(next);
      _newEmailCtrl.clear();
      _showBanner(
        (res['message'] ?? 'Verification sent to your new email.').toString(),
      );
      await _loadOverview();
    } catch (e) {
      _showBanner('Failed to update email: $e', isError: true);
    } finally {
      if (mounted) setState(() => _savingEmail = false);
    }
  }

  Future<void> _handleSetupMfa() async {
    setState(() => _mfaBusy = true);
    try {
      final res = await _users.setupMfa();
      setState(() {
        _mfaSecret = (res['secret'] ?? '').toString();
        _mfaOtpAuthUrl = (res['url'] ?? '').toString();
      });
    } catch (e) {
      _showBanner('Failed to start MFA setup: $e', isError: true);
    } finally {
      if (mounted) setState(() => _mfaBusy = false);
    }
  }

  Future<void> _handleVerifyMfa() async {
    final code = _mfaVerifyCtrl.text.trim();
    if (code.isEmpty) return;
    setState(() => _mfaBusy = true);
    try {
      await _users.verifyMfa(code);
      _mfaVerifyCtrl.clear();
      setState(() {
        _mfaSecret = null;
        _mfaOtpAuthUrl = null;
        _mfaEnabled = true;
      });
      _showBanner('Two-factor authentication is now enabled.');
      await _loadOverview();
    } catch (e) {
      _showBanner('Invalid MFA verification code: $e', isError: true);
    } finally {
      if (mounted) setState(() => _mfaBusy = false);
    }
  }

  Future<void> _handleDisableMfa() async {
    final code = _mfaDisableCtrl.text.trim();
    if (code.isEmpty) return;
    setState(() => _mfaBusy = true);
    try {
      await _users.disableMfa(code);
      _mfaDisableCtrl.clear();
      setState(() => _mfaEnabled = false);
      _showBanner('Two-factor authentication has been disabled.');
      await _loadOverview();
    } catch (e) {
      _showBanner('Failed to disable MFA: $e', isError: true);
    } finally {
      if (mounted) setState(() => _mfaBusy = false);
    }
  }

  Future<void> _handleChangePassword() async {
    final oldPwd = _oldPasswordCtrl.text;
    final newPwd = _newPasswordCtrl.text;
    final confirmPwd = _confirmPasswordCtrl.text;
    if (oldPwd.isEmpty || newPwd.length < 6) {
      _showBanner('New password must be at least 6 characters.', isError: true);
      return;
    }
    if (newPwd != confirmPwd) {
      _showBanner('New passwords do not match.', isError: true);
      return;
    }
    setState(() => _savingPassword = true);
    try {
      await _users.changePassword(oldPassword: oldPwd, newPassword: newPwd);
      _oldPasswordCtrl.clear();
      _newPasswordCtrl.clear();
      _confirmPasswordCtrl.clear();
      _showBanner('Password updated successfully.');
    } catch (e) {
      _showBanner('Failed to change password: $e', isError: true);
    } finally {
      if (mounted) setState(() => _savingPassword = false);
    }
  }

  Future<void> _handleLogoutAllDevices() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Log Out All Devices?'),
        content: const Text(
          'This will invalidate all active sessions across web and mobile devices.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Log Out All', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    await PushNotificationService.instance.unregisterDeviceToken();
    try {
      await _users.logoutAllDevices();
    } catch (_) {}
    await SessionContext.instance.clear();
    if (!mounted) return;
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const LoginPage()),
      (route) => false,
    );
  }

  Future<void> _showCancelSubscriptionDialog(Map<String, dynamic> sub) async {
    final pwdCtrl = TextEditingController();
    final mfaCtrl = TextEditingController();
    bool busy = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Cancel ${(sub['plan_name'] ?? 'Subscription').toString()}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Verify your identity to cancel this subscription.',
                style: TextStyle(fontSize: 13),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: pwdCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Account Password',
                  border: OutlineInputBorder(),
                ),
              ),
              if (_mfaEnabled) ...[
                const SizedBox(height: 10),
                TextField(
                  controller: mfaCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: '6-Digit MFA Code',
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: busy ? null : () => Navigator.pop(ctx),
              child: const Text('Keep Plan'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
              onPressed: busy
                  ? null
                  : () async {
                      setDialogState(() => busy = true);
                      try {
                        await _users.cancelAccountSubscription(
                          subscriptionId: (sub['id'] ?? '').toString(),
                          source: (sub['source'] ?? '').toString(),
                          password: pwdCtrl.text,
                          mfaCode: mfaCtrl.text,
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _showBanner('Subscription cancelled.');
                        await _loadOverview();
                      } catch (e) {
                        setDialogState(() => busy = false);
                        _showBanner('Cancellation failed: $e', isError: true);
                      }
                    },
              child: busy
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text(
                      'Confirm Cancel',
                      style: TextStyle(color: Colors.white),
                    ),
            ),
          ],
        ),
      ),
    );
    pwdCtrl.dispose();
    mfaCtrl.dispose();
  }

  void _showPaymentReceipt(Map<String, dynamic> payment) {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Payment Receipt',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              _receiptRow('Reference', (payment['reference'] ?? '-').toString()),
              _receiptRow('Module', (payment['app_module'] ?? '-').toString()),
              _receiptRow('Type', (payment['payment_type'] ?? '-').toString()),
              _receiptRow('Provider', (payment['provider'] ?? '-').toString()),
              _receiptRow('Status', (payment['status'] ?? '-').toString()),
              _receiptRow(
                'Base Amount',
                _formatNairaFromKobo(payment['base_amount_kobo'] as num?),
              ),
              _receiptRow(
                'Discount',
                _formatNairaFromKobo(payment['discount_kobo'] as num?),
              ),
              _receiptRow(
                'VAT',
                _formatNairaFromKobo(payment['vat_kobo'] as num?),
              ),
              _receiptRow(
                'Gateway Fee',
                _formatNairaFromKobo(payment['gateway_fee_kobo'] as num?),
              ),
              const Divider(height: 20),
              _receiptRow(
                'Total Paid',
                _formatNairaFromKobo(payment['total_amount_kobo'] as num?),
                bold: true,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _receiptRow(String label, String value, {bool bold = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 13,
              color: AppColors.darkBlue.withOpacity(0.65),
              fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
            ),
          ),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: TextStyle(
                fontSize: bold ? 15 : 13,
                color: AppColors.darkBlue,
                fontWeight: bold ? FontWeight.w900 : FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final displayName = _loadedName.isNotEmpty
        ? _loadedName
        : (SessionContext.instance.fullName.isNotEmpty
            ? SessionContext.instance.fullName
            : role);
    final displayEmail = _email.isNotEmpty
        ? _email
        : (SessionContext.instance.email.isNotEmpty
            ? SessionContext.instance.email
            : 'No email set');
    final avatarSeed = SessionContext.instance.userId.isNotEmpty
        ? SessionContext.instance.userId
        : displayName;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Account & Profile',
        actions: [
          IconButton(
            icon: const Icon(Icons.logout_outlined, color: Colors.white),
            tooltip: 'Sign Out',
            onPressed: () async {
              await SessionContext.instance.clear();
              if (!context.mounted) return;
              Navigator.pushAndRemoveUntil(
                context,
                MaterialPageRoute(builder: (_) => const LoginPage()),
                (route) => false,
              );
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadOverview,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Account Header Card
              MotionRise(
                child: Center(
                  child: Column(
                    children: [
                      Stack(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: AppColors.skyBlue.withOpacity(0.2),
                                  blurRadius: 20,
                                  offset: const Offset(0, 10),
                                ),
                              ],
                            ),
                            child: UserAvatar(
                              avatarUrl: _avatarUrl,
                              seed: avatarSeed,
                              radius: 48,
                            ),
                          ),
                          Positioned(
                            right: 0,
                            bottom: 0,
                            child: InkWell(
                              onTap: _showAvatarPicker,
                              borderRadius: BorderRadius.circular(20),
                              child: Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  color: AppColors.skyBlue,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: Colors.white,
                                    width: 2.5,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.camera_alt_rounded,
                                  color: Colors.white,
                                  size: 16,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(
                        displayName,
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        displayEmail,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.darkBlue.withOpacity(0.55),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        children: [
                          _statusChip(
                            role.toUpperCase(),
                            AppColors.skyBlue,
                          ),
                          _statusChip(
                            _mfaEnabled ? 'MFA Protected' : 'MFA Not Enabled',
                            _mfaEnabled ? Colors.green : Colors.amber.shade800,
                          ),
                          if (_coinBalance > 0)
                            _statusChip(
                              '$_coinBalance Coins',
                              const Color(0xFF6366F1),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 18),

              if (_bannerMessage != null) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: _bannerIsError
                        ? Colors.red.shade50
                        : Colors.green.shade50,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: _bannerIsError
                          ? Colors.red.shade200
                          : Colors.green.shade200,
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          _bannerMessage!,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: _bannerIsError
                                ? Colors.red.shade800
                                : Colors.green.shade800,
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, size: 18),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(),
                        onPressed: () => setState(() => _bannerMessage = null),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
              ],

              // 4-Tab Pill Bar
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: _AccountTab.values.map((tab) {
                    final active = _activeTab == tab;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        avatar: Icon(
                          tab.icon,
                          size: 16,
                          color: active ? Colors.white : AppColors.darkBlue,
                        ),
                        label: Text(tab.label),
                        selected: active,
                        onSelected: (_) => setState(() => _activeTab = tab),
                        selectedColor: AppColors.skyBlue,
                        backgroundColor: Colors.white,
                        labelStyle: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: active ? Colors.white : AppColors.darkBlue,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                          side: BorderSide(
                            color: active
                                ? AppColors.skyBlue
                                : Colors.grey.shade200,
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),

              if (_loading) ...[
                const SizedBox(height: 12),
                const LinearProgressIndicator(minHeight: 3),
              ],

              const SizedBox(height: 18),

              if (_activeTab == _AccountTab.profile) _buildProfileTab(),
              if (_activeTab == _AccountTab.security) _buildSecurityTab(),
              if (_activeTab == _AccountTab.subscriptions)
                _buildSubscriptionsTab(),
              if (_activeTab == _AccountTab.payments) _buildPaymentsTab(),

              const SizedBox(height: 36),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusChip(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }

  Widget _card({required Widget child}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: child,
    );
  }

  Widget _buildProfileTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Personal Information',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  TextButton.icon(
                    onPressed: _showAvatarPicker,
                    icon: const Icon(Icons.face_retouching_natural, size: 16),
                    label: const Text('Change Avatar'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _fullNameCtrl,
                decoration: const InputDecoration(
                  labelText: 'Full Name',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Phone Number',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      value: _sex,
                      decoration: const InputDecoration(
                        labelText: 'Sex',
                        border: OutlineInputBorder(),
                      ),
                      items: const [
                        DropdownMenuItem(value: '', child: Text('Select')),
                        DropdownMenuItem(value: 'Male', child: Text('Male')),
                        DropdownMenuItem(
                            value: 'Female', child: Text('Female')),
                        DropdownMenuItem(value: 'Other', child: Text('Other')),
                      ],
                      onChanged: (v) => setState(() => _sex = v ?? ''),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextField(
                      controller: _dobCtrl,
                      readOnly: true,
                      onTap: _pickDob,
                      decoration: const InputDecoration(
                        labelText: 'Date of Birth',
                        hintText: 'YYYY-MM-DD',
                        suffixIcon: Icon(Icons.calendar_today_rounded, size: 18),
                        border: OutlineInputBorder(),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _addressCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Address',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.skyBlue,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: _savingProfile ? null : _handleSaveProfile,
                  child: _savingProfile
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Text(
                          'Save Profile',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Change Email',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _newEmailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'New Email Address',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: _savingEmail ? null : _handleChangeEmail,
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    _savingEmail ? 'Sending...' : 'Update Email',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        const Text(
          'Linked Schools & Workspaces',
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        _buildSchoolCard(),
        if (_workspaces.isNotEmpty) ...[
          const SizedBox(height: 10),
          _card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: _workspaces.map((ws) {
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(
                    Icons.apartment_rounded,
                    color: AppColors.skyBlue,
                  ),
                  title: Text(
                    (ws['tenant_name'] ?? ws['slug'] ?? 'Workspace').toString(),
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: Text(
                    'Role: ${(ws['role'] ?? 'Member').toString()} · ${(ws['subscription_tier'] ?? '').toString()}',
                  ),
                );
              }).toList(),
            ),
          ),
        ],
        if ((_referralCode != null && _referralCode!.isNotEmpty) ||
            (_referralSlug != null && _referralSlug!.isNotEmpty)) ...[
          const SizedBox(height: 20),
          const Text(
            'Referral Code & Invite Link',
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w900,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 10),
          _buildReferralCard(),
        ],
      ],
    );
  }

  Widget _buildSecurityTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Two-Factor Authentication (TOTP MFA)',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  _statusChip(
                    _mfaEnabled ? 'Enabled' : 'Disabled',
                    _mfaEnabled ? Colors.green : Colors.amber.shade800,
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Protect your ResultsPRO & Scholars.ng account with an authenticator app.',
                style: TextStyle(
                  fontSize: 13,
                  color: AppColors.darkBlue.withOpacity(0.65),
                ),
              ),
              const SizedBox(height: 12),
              if (!_mfaEnabled && _mfaSecret == null)
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.skyBlue,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    onPressed: _mfaBusy ? null : _handleSetupMfa,
                    icon: const Icon(Icons.qr_code_2_rounded),
                    label: const Text(
                      'Enable Two-Factor Auth',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              if (!_mfaEnabled && _mfaSecret != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.grey.shade50,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey.shade200),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Authenticator Secret Key',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Expanded(
                            child: SelectableText(
                              _mfaSecret!,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.copy_rounded, size: 18),
                            onPressed: () {
                              Clipboard.setData(
                                ClipboardData(text: _mfaSecret!),
                              );
                              _showBanner('MFA secret copied to clipboard.');
                            },
                          ),
                        ],
                      ),
                      if (_mfaOtpAuthUrl != null && _mfaOtpAuthUrl!.isNotEmpty)
                        TextButton.icon(
                          onPressed: () {
                            Clipboard.setData(
                              ClipboardData(text: _mfaOtpAuthUrl!),
                            );
                            _showBanner('Authenticator URI copied.');
                          },
                          icon: const Icon(Icons.link_rounded, size: 16),
                          label: const Text('Copy otpauth:// URI'),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _mfaVerifyCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: '6-Digit Verification Code',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.green,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                    ),
                    onPressed: _mfaBusy ? null : _handleVerifyMfa,
                    child: const Text(
                      'Verify & Enable MFA',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
              if (_mfaEnabled) ...[
                TextField(
                  controller: _mfaDisableCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Enter 6-Digit Code to Disable MFA',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.redAccent,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                    ),
                    onPressed: _mfaBusy ? null : _handleDisableMfa,
                    child: const Text(
                      'Disable MFA',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Change Password',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _oldPasswordCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Current Password',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _newPasswordCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'New Password',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _confirmPasswordCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Confirm New Password',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.darkBlue,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: _savingPassword ? null : _handleChangePassword,
                  child: const Text(
                    'Update Password',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Active Sessions',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'Revoke all active login sessions on other browsers and devices.',
                style: TextStyle(
                  fontSize: 13,
                  color: AppColors.darkBlue.withOpacity(0.65),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.redAccent,
                    side: const BorderSide(color: Colors.redAccent),
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  onPressed: _handleLogoutAllDevices,
                  icon: const Icon(Icons.logout_rounded),
                  label: const Text(
                    'Log Out All Devices',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSubscriptionsTab() {
    if (_subscriptions.isEmpty) {
      return _card(
        child: const Padding(
          padding: EdgeInsets.symmetric(vertical: 20),
          child: Center(
            child: Text(
              'No active cross-app subscriptions found.',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: AppColors.darkBlue,
              ),
            ),
          ),
        ),
      );
    }

    return Column(
      children: _subscriptions.map((sub) {
        final canCancel = sub['can_cancel'] == true;
        final status = (sub['status'] ?? 'active').toString();
        final module = (sub['app_module'] ?? 'SUITE').toString();
        final planName = (sub['plan_name'] ?? 'Plan').toString();
        final cycle = (sub['billing_cycle'] ?? '').toString();
        final price = (sub['price'] ?? '').toString();
        final expiry = (sub['renewal_or_expiry_at'] ?? '').toString();
        final tenantName = (sub['tenant_name'] ?? '').toString();

        return Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: _card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _statusChip(module.toUpperCase(), AppColors.skyBlue),
                    _statusChip(
                      status.toUpperCase(),
                      status.toLowerCase() == 'active'
                          ? Colors.green
                          : Colors.grey,
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  planName,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue,
                  ),
                ),
                if (tenantName.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    'Workspace: $tenantName',
                    style: TextStyle(
                      fontSize: 13,
                      color: AppColors.darkBlue.withOpacity(0.65),
                    ),
                  ),
                ],
                if (cycle.isNotEmpty || price.isNotEmpty || expiry.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    [
                      if (price.isNotEmpty) price,
                      if (cycle.isNotEmpty) cycle,
                      if (expiry.isNotEmpty)
                        'Renews/Expires: ${expiry.length >= 10 ? expiry.substring(0, 10) : expiry}',
                    ].join(' · '),
                    style: TextStyle(
                      fontSize: 12,
                      color: AppColors.darkBlue.withOpacity(0.6),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                if (canCancel) ...[
                  const SizedBox(height: 12),
                  Align(
                    alignment: Alignment.centerRight,
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.redAccent,
                        side: const BorderSide(color: Colors.redAccent),
                      ),
                      onPressed: () => _showCancelSubscriptionDialog(sub),
                      child: const Text('Cancel Subscription'),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildPaymentsTab() {
    final avail = (_wallet['available_balance_ngn'] as num?) ?? 0;
    final earned = (_wallet['total_earned_ngn'] as num?) ?? 0;
    final withdrawn = (_wallet['total_withdrawn_ngn'] as num?) ?? 0;
    final coins = (_wallet['coin_balance'] as num?) ?? _coinBalance;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Referral Wallet & Coins',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _walletMetric(
                      'Available Balance',
                      _formatNaira(avail),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _walletMetric('Total Earned', _formatNaira(earned)),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _walletMetric(
                      'Withdrawn',
                      _formatNaira(withdrawn),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _walletMetric('Coin Balance', '${coins.toInt()}'),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        const Text(
          'Payment History & Receipts',
          style: TextStyle(
            fontSize: 17,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        if (_payments.isEmpty)
          _card(
            child: const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: Text(
                  'No payment intents recorded yet.',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
              ),
            ),
          )
        else
          ..._payments.map((p) {
            final totalKobo = p['total_amount_kobo'] as num?;
            final status = (p['status'] ?? '').toString();
            final ref = (p['reference'] ?? '').toString();
            final mod = (p['app_module'] ?? '').toString();
            final pType = (p['payment_type'] ?? '').toString();
            final paidAt = (p['paid_at'] ?? p['created_at'] ?? '').toString();
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: InkWell(
                onTap: () => _showPaymentReceipt(p),
                borderRadius: BorderRadius.circular(20),
                child: _card(
                  child: Row(
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: AppColors.skyBlue.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.receipt_long_rounded,
                          color: AppColors.skyBlue,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '$mod · $pType',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkBlue,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '$ref${paidAt.length >= 10 ? ' · ${paidAt.substring(0, 10)}' : ''}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12,
                                color: AppColors.darkBlue.withOpacity(0.6),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            _formatNairaFromKobo(totalKobo),
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              color: AppColors.darkBlue,
                            ),
                          ),
                          const SizedBox(height: 4),
                          _statusChip(
                            status.toUpperCase(),
                            status.toLowerCase() == 'paid' ||
                                    status.toLowerCase() == 'success'
                                ? Colors.green
                                : Colors.amber.shade800,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
      ],
    );
  }

  Widget _walletMetric(String label, String value) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8F9FC),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              color: AppColors.darkBlue.withOpacity(0.6),
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w900,
              color: AppColors.darkBlue,
            ),
          ),
        ],
      ),
    );
  }

  void _showWorkspaceSwitcher() {
    final memberships = SessionContext.instance.memberships;
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                memberships.isNotEmpty
                    ? 'Switch School / Workspace'
                    : 'Switch Active Role',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              if (memberships.isNotEmpty)
                ...memberships.map(
                  (m) => ListTile(
                    leading: const Icon(
                      Icons.school_outlined,
                      color: AppColors.skyBlue,
                    ),
                    title: Text(
                      m.tenantName.isNotEmpty ? m.tenantName : m.tenantSlug,
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text('Role: ${m.role}'),
                    trailing: m.tenantId == SessionContext.instance.tenantId
                        ? const Icon(Icons.check_circle, color: Colors.green)
                        : null,
                    onTap: () async {
                      Navigator.pop(ctx);
                      await SessionContext.instance.switchTenant(m);
                      await EntitlementService.instance.refreshTenantModules();
                      if (!mounted) return;
                      Navigator.pushAndRemoveUntil(
                        context,
                        MaterialPageRoute(
                          builder: (_) => DashboardPage(
                            role: SessionContext.instance.role.label,
                          ),
                        ),
                        (route) => false,
                      );
                    },
                  ),
                )
              else
                ...SuiteRole.values.map(
                  (r) => ListTile(
                    leading: const Icon(
                      Icons.person_outline,
                      color: AppColors.skyBlue,
                    ),
                    title: Text(
                      r.label,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    trailing: r == SessionContext.instance.role
                        ? const Icon(Icons.check_circle, color: Colors.green)
                        : null,
                    onTap: () {
                      Navigator.pop(ctx);
                      SessionContext.instance.switchRole(r);
                      Navigator.pushAndRemoveUntil(
                        context,
                        MaterialPageRoute(
                          builder: (_) => DashboardPage(role: r.label),
                        ),
                        (route) => false,
                      );
                    },
                  ),
                ),
              const Divider(),
              ListTile(
                leading: const Icon(
                  Icons.add_business_outlined,
                  color: AppColors.skyBlue,
                ),
                title: const Text(
                  'Join Another School',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const JoinSchoolPage()),
                  );
                },
              ),
              ListTile(
                leading: const Icon(
                  Icons.domain_add_outlined,
                  color: AppColors.skyBlue,
                ),
                title: const Text(
                  'Create a School Portal',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const SchoolOnboardingPage(),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSchoolCard() {
    final activeTenant = SessionContext.instance.tenantSlug.isNotEmpty
        ? SessionContext.instance.tenantSlug
        : 'ResultsPro Workspace';
    final tenantMeta = SessionContext.instance.tenantId.isNotEmpty
        ? 'Tap to switch workspace or role'
        : 'Tap to switch active role';

    return InkWell(
      onTap: _showWorkspaceSwitcher,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.02),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: AppColors.skyBlue.withOpacity(0.1),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.school_outlined,
                color: AppColors.skyBlue,
                size: 30,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    activeTenant,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(
                        Icons.swap_horiz_rounded,
                        size: 14,
                        color: AppColors.darkBlue.withOpacity(0.5),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          tenantMeta,
                          style: TextStyle(
                            fontSize: 13,
                            color: AppColors.darkBlue.withOpacity(0.5),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right,
              color: AppColors.darkBlue.withOpacity(0.3),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReferralCard() {
    final code = _referralCode ?? '';
    final shareSlug =
        (_referralSlug != null && _referralSlug!.isNotEmpty) ? _referralSlug! : code;
    final inviteUrl =
        shareSlug.isNotEmpty ? 'https://resultspro.ng/ref/$shareSlug' : '';
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.02),
            blurRadius: 15,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppColors.skyBlue.withOpacity(0.1),
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(
              Icons.card_giftcard_rounded,
              color: AppColors.skyBlue,
              size: 24,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (code.isNotEmpty)
                  Text(
                    code,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                if (inviteUrl.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    inviteUrl,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12,
                      color: AppColors.darkBlue.withOpacity(0.6),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
              elevation: 0,
            ),
            onPressed: () {
              final textToCopy = inviteUrl.isNotEmpty ? inviteUrl : code;
              if (textToCopy.isEmpty) return;
              Clipboard.setData(ClipboardData(text: textToCopy));
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Referral link copied to clipboard!'),
                ),
              );
            },
            icon: const Icon(Icons.copy_rounded, size: 16),
            label: const Text(
              'Copy',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
