import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../widgets/auth_chrome.dart';
import 'verify_email_page.dart';

class SignUpPage extends StatefulWidget {
  const SignUpPage({super.key});

  @override
  State<SignUpPage> createState() => _SignUpPageState();
}

class _SignUpPageState extends State<SignUpPage> {
  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _phoneOtpController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _schoolDomainController = TextEditingController();
  final TextEditingController _referralController = TextEditingController();

  bool _obscurePassword = true;
  bool _agreeToTerms = false;
  bool _submitting = false;

  String _track = 'join_school';
  String _joinRole = 'student';
  bool _lookingUpSchool = false;
  String? _resolvedTenantId;
  String? _resolvedTenantSlug;
  String? _resolvedSchoolName;

  bool _phoneOtpSent = false;
  bool _phoneVerified = false;
  bool _phoneOtpBusy = false;

  static const List<Map<String, String>> _tracks = [
    {'id': 'join_school', 'label': 'Join School'},
    {'id': 'parent', 'label': 'Parent'},
    {'id': 'create_school', 'label': 'Create School'},
    {'id': 'tutor', 'label': 'Tutor'},
    {'id': 'student', 'label': 'Learner'},
  ];

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _phoneOtpController.dispose();
    _passwordController.dispose();
    _schoolDomainController.dispose();
    _referralController.dispose();
    super.dispose();
  }

  Future<void> _lookupSchool() async {
    final domain = _schoolDomainController.text.trim();
    if (domain.isEmpty) return;
    setState(() => _lookingUpSchool = true);
    try {
      final resp = await SuiteServices.instance.users.resolveTenant(domain);
      final data = resp['data'] is Map<String, dynamic>
          ? resp['data'] as Map<String, dynamic>
          : resp;
      final id = (data['id'] ?? data['tenant_id'] ?? '').toString();
      if (id.isEmpty) throw ApiException(404, 'School not found');
      if (!mounted) return;
      setState(() {
        _resolvedTenantId = id;
        _resolvedTenantSlug = (data['slug'] ?? domain).toString();
        _resolvedSchoolName = (data['name'] ?? _resolvedTenantSlug).toString();
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Lookup failed: $e')));
    } finally {
      if (mounted) setState(() => _lookingUpSchool = false);
    }
  }

  Future<void> _sendPhoneOtp() async {
    final phone = _phoneController.text.trim();
    if (phone.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter your phone number first.')),
      );
      return;
    }
    setState(() => _phoneOtpBusy = true);
    try {
      await SuiteServices.instance.users.sendPhoneOtp(phone);
      if (!mounted) return;
      setState(() => _phoneOtpSent = true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('SMS verification code sent.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not send OTP: $e')));
    } finally {
      if (mounted) setState(() => _phoneOtpBusy = false);
    }
  }

  Future<void> _verifyPhoneOtp() async {
    final phone = _phoneController.text.trim();
    final code = _phoneOtpController.text.trim();
    if (phone.isEmpty || code.length < 4) return;
    setState(() => _phoneOtpBusy = true);
    try {
      await SuiteServices.instance.users.verifyPhoneOtp(phone: phone, code: code);
      if (!mounted) return;
      setState(() => _phoneVerified = true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Phone number verified!')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('OTP check failed: $e')));
    } finally {
      if (mounted) setState(() => _phoneOtpBusy = false);
    }
  }

  Future<void> _handleSignUp() async {
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    if (name.isEmpty || email.isEmpty || password.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please fill in name, email, and password.')),
      );
      return;
    }
    if (!_agreeToTerms) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please accept the Terms of Service.')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      await SuiteServices.instance.users.signup({
        'full_name': name,
        'email': email,
        'phone': _phoneController.text.trim(),
        'password': password,
        if (_resolvedTenantId != null && _resolvedTenantId!.isNotEmpty)
          'tenant_id': _resolvedTenantId,
        if (_resolvedTenantSlug != null && _resolvedTenantSlug!.isNotEmpty)
          'tenant_slug': _resolvedTenantSlug,
        if (_referralController.text.trim().isNotEmpty)
          'referral_code': _referralController.text.trim(),
      });
      if (!mounted) return;
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (_) => VerifyEmailPage(
            email: email,
            password: password,
            onboardingTrack: _track,
            tenantId: _resolvedTenantId,
            tenantSlug: _resolvedTenantSlug,
            requestedRole: _track == 'join_school' ? _joinRole : _track,
            referralCode: _referralController.text.trim(),
          ),
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Sign up failed: $e')));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthGradientScaffold(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Create Account',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary,
              letterSpacing: -0.4,
            ),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _tracks.map((t) {
              final selected = _track == t['id'];
              return ChoiceChip(
                label: Text(t['label']!),
                selected: selected,
                showCheckmark: false,
                backgroundColor: const Color(0xFFF8FAFC),
                selectedColor: const Color(0xFF146EF5),
                shape: const StadiumBorder(),
                side: BorderSide(
                  color: selected ? Colors.transparent : const Color(0xFFE2E8F0),
                ),
                labelStyle: TextStyle(
                  fontSize: 12,
                  color: selected ? Colors.white : AppColors.textSecondary,
                  fontWeight: FontWeight.w700,
                ),
                onSelected: (_) => setState(() => _track = t['id']!),
              );
            }).toList(),
          ),
          const SizedBox(height: 18),
          if (_track == 'join_school') ...[
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _schoolDomainController,
                    decoration: authInputDecoration(
                      hint: 'School subdomain (e.g. greenwood.scholars.ng)',
                      icon: Icons.school_outlined,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 16,
                    ),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: _lookingUpSchool ? null : _lookupSchool,
                  child: _lookingUpSchool
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Text(
                          'Find',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                ),
              ],
            ),
            if (_resolvedSchoolName != null) ...[
              const SizedBox(height: 8),
              Text(
                'School: $_resolvedSchoolName',
                style: const TextStyle(
                  color: AppColors.success,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                ChoiceChip(
                  label: const Text('Student'),
                  selected: _joinRole == 'student',
                  showCheckmark: false,
                  backgroundColor: const Color(0xFFF8FAFC),
                  selectedColor: const Color(0xFF146EF5),
                  shape: const StadiumBorder(),
                  side: BorderSide(
                    color: _joinRole == 'student'
                        ? Colors.transparent
                        : const Color(0xFFE2E8F0),
                  ),
                  labelStyle: TextStyle(
                    fontSize: 12,
                    color: _joinRole == 'student'
                        ? Colors.white
                        : AppColors.textSecondary,
                    fontWeight: FontWeight.w700,
                  ),
                  onSelected: (_) => setState(() => _joinRole = 'student'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('Teacher'),
                  selected: _joinRole == 'teacher',
                  showCheckmark: false,
                  backgroundColor: const Color(0xFFF8FAFC),
                  selectedColor: const Color(0xFF146EF5),
                  shape: const StadiumBorder(),
                  side: BorderSide(
                    color: _joinRole == 'teacher'
                        ? Colors.transparent
                        : const Color(0xFFE2E8F0),
                  ),
                  labelStyle: TextStyle(
                    fontSize: 12,
                    color: _joinRole == 'teacher'
                        ? Colors.white
                        : AppColors.textSecondary,
                    fontWeight: FontWeight.w700,
                  ),
                  onSelected: (_) => setState(() => _joinRole = 'teacher'),
                ),
              ],
            ),
            const SizedBox(height: 14),
          ],
          TextField(
            controller: _nameController,
            decoration: authInputDecoration(
              hint: 'Full Name',
              icon: Icons.person_outline,
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
            decoration: authInputDecoration(
              hint: 'Email Address',
              icon: Icons.mail_outline_rounded,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  decoration: authInputDecoration(
                    hint: 'Phone Number',
                    icon: Icons.phone_outlined,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              TextButton(
                onPressed: (_phoneOtpBusy || _phoneVerified) ? null : _sendPhoneOtp,
                child: Text(
                  _phoneVerified
                      ? 'Verified'
                      : (_phoneOtpSent ? 'Resend' : 'Verify'),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          if (_phoneOtpSent && !_phoneVerified) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _phoneOtpController,
                    keyboardType: TextInputType.number,
                    decoration: authInputDecoration(
                      hint: '6-digit SMS code',
                      icon: Icons.sms_outlined,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                    foregroundColor: Colors.white,
                    shape: const StadiumBorder(),
                  ),
                  onPressed: _phoneOtpBusy ? null : _verifyPhoneOtp,
                  child: const Text('Confirm'),
                ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          TextField(
            controller: _passwordController,
            obscureText: _obscurePassword,
            decoration: authInputDecoration(
              hint: 'Password',
              icon: Icons.lock_outline_rounded,
              suffixIcon: IconButton(
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  size: 18,
                  color: AppColors.textSecondary,
                ),
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
              ),
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _referralController,
            decoration: authInputDecoration(
              hint: 'Referral Code (Optional)',
              icon: Icons.card_giftcard_outlined,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              SizedBox(
                width: 24,
                height: 24,
                child: Checkbox(
                  value: _agreeToTerms,
                  onChanged: (val) =>
                      setState(() => _agreeToTerms = val ?? false),
                  activeColor: const Color(0xFF146EF5),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(6),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'I agree to the Terms of Service and Privacy Policy',
                  style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
              ),
            ],
          ),
          const SizedBox(height: 22),
          AuthGradientButton(
            label: 'Create Account',
            loading: _submitting,
            onPressed: _agreeToTerms ? _handleSignUp : null,
          ),
          const SizedBox(height: 22),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Text(
                'Already have an account? ',
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
              GestureDetector(
                onTap: () => Navigator.pop(context),
                child: const Text(
                  'Sign In',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF146EF5),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
