import 'dart:ui';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';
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
    return Scaffold(
      body: Stack(
        fit: StackFit.expand,
        children: [
          Positioned.fill(
            child: Image.asset('assets/images/skies.jpeg', fit: BoxFit.cover),
          ),
          Positioned.fill(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 15, sigmaY: 15),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.white.withValues(alpha: 0.3),
                      AppColors.darkBlue.withValues(alpha: 0.15),
                    ],
                  ),
                ),
              ),
            ),
          ),
          SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 32),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: 28),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.2),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.arrow_back_ios_new_rounded,
                          color: Colors.white, size: 20),
                    ),
                  ),
                  const SizedBox(height: 20),
                  const ScrollReveal(
                    child: Text(
                      'Create Account',
                      style: TextStyle(
                        fontSize: 34,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                        letterSpacing: -1,
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Choose how you want to get started.',
                    style: TextStyle(
                      fontSize: 15,
                      color: AppColors.darkBlue.withValues(alpha: 0.75),
                      fontWeight: FontWeight.w600,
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
                        backgroundColor: Colors.white.withValues(alpha: 0.9),
                        selectedColor: AppColors.skyBlue,
                        shape: const StadiumBorder(),
                        side: BorderSide(
                          color: selected
                              ? Colors.transparent
                              : AppColors.darkBlue.withValues(alpha: 0.12),
                        ),
                        labelStyle: TextStyle(
                          color: selected ? Colors.white : AppColors.darkBlue,
                          fontWeight: FontWeight.w700,
                        ),
                        onSelected: (_) => setState(() => _track = t['id']!),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 20),
                  if (_track == 'join_school') ...[
                    Row(
                      children: [
                        Expanded(
                          child: _buildTextField(
                            hint: 'School Subdomain (e.g. greenwood.scholars.ng)',
                            icon: Icons.school_outlined,
                            controller: _schoolDomainController,
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.skyBlue,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 14, vertical: 18),
                            shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16)),
                          ),
                          onPressed: _lookingUpSchool ? null : _lookupSchool,
                          child: _lookingUpSchool
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(
                                      strokeWidth: 2, color: Colors.white),
                                )
                              : const Text('Find'),
                        ),
                      ],
                    ),
                    if (_resolvedSchoolName != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        'School: $_resolvedSchoolName',
                        style: const TextStyle(
                            color: Colors.green, fontWeight: FontWeight.w800),
                      ),
                    ],
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        ChoiceChip(
                          label: const Text('Student'),
                          selected: _joinRole == 'student',
                          showCheckmark: false,
                          backgroundColor: Colors.white.withValues(alpha: 0.9),
                          selectedColor: AppColors.skyBlue,
                          shape: const StadiumBorder(),
                          side: BorderSide(
                            color: _joinRole == 'student'
                                ? Colors.transparent
                                : AppColors.darkBlue.withValues(alpha: 0.12),
                          ),
                          labelStyle: TextStyle(
                            color: _joinRole == 'student'
                                ? Colors.white
                                : AppColors.darkBlue,
                            fontWeight: FontWeight.w700,
                          ),
                          onSelected: (_) =>
                              setState(() => _joinRole = 'student'),
                        ),
                        const SizedBox(width: 8),
                        ChoiceChip(
                          label: const Text('Teacher'),
                          selected: _joinRole == 'teacher',
                          showCheckmark: false,
                          backgroundColor: Colors.white.withValues(alpha: 0.9),
                          selectedColor: AppColors.skyBlue,
                          shape: const StadiumBorder(),
                          side: BorderSide(
                            color: _joinRole == 'teacher'
                                ? Colors.transparent
                                : AppColors.darkBlue.withValues(alpha: 0.12),
                          ),
                          labelStyle: TextStyle(
                            color: _joinRole == 'teacher'
                                ? Colors.white
                                : AppColors.darkBlue,
                            fontWeight: FontWeight.w700,
                          ),
                          onSelected: (_) =>
                              setState(() => _joinRole = 'teacher'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                  ],
                  _buildTextField(
                    hint: 'Full Name',
                    icon: Icons.person_outline,
                    controller: _nameController,
                  ),
                  const SizedBox(height: 16),
                  _buildTextField(
                    hint: 'Email Address',
                    icon: Icons.email_outlined,
                    keyboardType: TextInputType.emailAddress,
                    controller: _emailController,
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _buildTextField(
                          hint: 'Phone Number',
                          icon: Icons.phone_android_outlined,
                          keyboardType: TextInputType.phone,
                          controller: _phoneController,
                        ),
                      ),
                      const SizedBox(width: 8),
                      TextButton(
                        onPressed:
                            (_phoneOtpBusy || _phoneVerified) ? null : _sendPhoneOtp,
                        child: Text(_phoneVerified
                            ? 'Verified'
                            : (_phoneOtpSent ? 'Resend' : 'Verify')),
                      ),
                    ],
                  ),
                  if (_phoneOtpSent && !_phoneVerified) ...[
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: _buildTextField(
                            hint: '6-Digit SMS Code',
                            icon: Icons.sms_outlined,
                            keyboardType: TextInputType.number,
                            controller: _phoneOtpController,
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          onPressed: _phoneOtpBusy ? null : _verifyPhoneOtp,
                          child: const Text('Confirm'),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 16),
                  _buildTextField(
                    hint: 'Password',
                    icon: Icons.lock_outline,
                    isPassword: true,
                    obscureText: _obscurePassword,
                    controller: _passwordController,
                    onTogglePassword: () =>
                        setState(() => _obscurePassword = !_obscurePassword),
                  ),
                  const SizedBox(height: 16),
                  _buildTextField(
                    hint: 'Agent / Referral Code (Optional)',
                    icon: Icons.card_giftcard_outlined,
                    controller: _referralController,
                  ),
                  const SizedBox(height: 20),
                  Row(
                    children: [
                      SizedBox(
                        width: 24,
                        height: 24,
                        child: Checkbox(
                          value: _agreeToTerms,
                          onChanged: (val) =>
                              setState(() => _agreeToTerms = val ?? false),
                          activeColor: AppColors.skyBlue,
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(6)),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          'I agree to the Terms of Service and Privacy Policy',
                          style: TextStyle(
                            fontSize: 13,
                            color: AppColors.darkBlue.withValues(alpha: 0.75),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 28),
                  SizedBox(
                    width: double.infinity,
                    height: 60,
                    child: ElevatedButton(
                      onPressed:
                          (_agreeToTerms && !_submitting) ? _handleSignUp : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.skyBlue,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20)),
                      ),
                      child: _submitting
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                  strokeWidth: 2, color: Colors.white),
                            )
                          : const Text(
                              'SIGN UP & VERIFY EMAIL',
                              style: TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 1.2),
                            ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  Center(
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text(
                          'Already have an account? ',
                          style: TextStyle(color: AppColors.darkBlue),
                        ),
                        TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text(
                            'Login',
                            style: TextStyle(
                                color: AppColors.skyBlue,
                                fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTextField({
    required String hint,
    required IconData icon,
    bool isPassword = false,
    bool obscureText = false,
    VoidCallback? onTogglePassword,
    TextInputType? keyboardType,
    TextEditingController? controller,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: TextField(
        controller: controller,
        obscureText: obscureText,
        keyboardType: keyboardType,
        style: const TextStyle(
            color: AppColors.darkBlue, fontWeight: FontWeight.bold),
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: TextStyle(
              color: AppColors.darkBlue.withValues(alpha: 0.4),
              fontWeight: FontWeight.normal),
          prefixIcon: Icon(icon, color: AppColors.skyBlue, size: 22),
          suffixIcon: isPassword
              ? IconButton(
                  icon: Icon(
                    obscureText
                        ? Icons.visibility_off_outlined
                        : Icons.visibility_outlined,
                    color: AppColors.darkBlue.withValues(alpha: 0.4),
                    size: 20,
                  ),
                  onPressed: onTogglePassword,
                )
              : null,
          border: InputBorder.none,
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
        ),
      ),
    );
  }
}
