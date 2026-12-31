import 'dart:async';
import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/notifications/push_notification_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';
import '../widgets/auth_chrome.dart';
import 'forgot_password_page.dart';
import 'sign_up_page.dart';
import 'verify_email_page.dart';

class LoginPage extends StatefulWidget {
  final String? role;
  const LoginPage({super.key, this.role});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _otpController = TextEditingController();

  bool _obscurePassword = true;
  bool _isLoading = false;
  bool _otpSent = false;
  bool _otpBusy = false;
  bool _phoneVerified = false;
  bool _usePhoneOtp = false;
  String? _errorMsg;
  bool _showVerifyAction = false;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _phoneController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  Future<void> _completeAuthenticatedNavigation(Map<String, dynamic> resp) async {
    SessionContext.instance.hydrateFromAuthResponse(
      resp,
      fallbackRole: SuiteRole.fromString(widget.role ?? 'Student'),
    );
    await EntitlementService.instance.refreshTenantModules();
    unawaited(PushNotificationService.instance.syncDeviceToken());
    if (!mounted) return;
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(
        builder: (context) =>
            DashboardPage(role: SessionContext.instance.role.label),
      ),
      (route) => false,
    );
  }

  Future<void> _showInviteCodeDialog() async {
    final codeCtrl = TextEditingController();
    final passwordCtrl = TextEditingController();
    Map<String, dynamic>? preview;
    String? inlineError;
    bool busy = false;

    await showDialog<void>(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('School Invite Code'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Enter the invite code sent by your school admin (e.g. MOB-PRN-XXXXXX).',
                  style: TextStyle(fontSize: 13),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: codeCtrl,
                  textCapitalization: TextCapitalization.characters,
                  enabled: preview == null && !busy,
                  decoration: const InputDecoration(
                    labelText: 'Invite Code',
                    hintText: 'MOB-PRN-...',
                    border: OutlineInputBorder(),
                  ),
                ),
                if (preview != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEFF6FF),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      'Welcome, ${preview!['full_name'] ?? 'User'} (${preview!['role'] ?? ''}) at ${preview!['school_name'] ?? preview!['tenant_slug'] ?? 'School'}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0A2E70),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: passwordCtrl,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: preview!['requires_password_setup'] == true
                          ? 'Create Password (min 6 chars)'
                          : 'Enter Your Password',
                      border: const OutlineInputBorder(),
                    ),
                  ),
                ],
                if (inlineError != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    inlineError!,
                    style: const TextStyle(
                      fontSize: 12,
                      color: Color(0xFFDC2626),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: busy ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            if (preview == null)
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        final code = codeCtrl.text.trim();
                        if (code.isEmpty) {
                          setDialogState(
                              () => inlineError = 'Enter your invite code.');
                          return;
                        }
                        setDialogState(() {
                          busy = true;
                          inlineError = null;
                        });
                        try {
                          final resp = await SuiteServices.instance.users
                              .previewMobileInvite(code);
                          setDialogState(() {
                            preview = resp;
                            busy = false;
                          });
                        } on ApiException catch (e) {
                          setDialogState(() {
                            busy = false;
                            inlineError = e.message;
                          });
                        } catch (e) {
                          setDialogState(() {
                            busy = false;
                            inlineError = 'Verification failed: $e';
                          });
                        }
                      },
                child: busy
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Verify Code'),
              )
            else
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        final pw = passwordCtrl.text.trim();
                        final needsSetup =
                            preview!['requires_password_setup'] == true;
                        if (pw.length < (needsSetup ? 6 : 1)) {
                          setDialogState(() => inlineError = needsSetup
                              ? 'Password must be at least 6 characters.'
                              : 'Enter your password.');
                          return;
                        }
                        setDialogState(() {
                          busy = true;
                          inlineError = null;
                        });
                        try {
                          final authResp = await SuiteServices.instance.users
                              .redeemMobileInvite(
                            inviteCode: codeCtrl.text.trim(),
                            newPassword: needsSetup ? pw : null,
                            password: needsSetup ? null : pw,
                            devicePlatform: 'ResultsPro Mobile',
                          );
                          if (ctx.mounted) Navigator.pop(ctx);
                          await _completeAuthenticatedNavigation(authResp);
                        } on ApiException catch (e) {
                          setDialogState(() {
                            busy = false;
                            inlineError = e.message;
                          });
                        } catch (e) {
                          setDialogState(() {
                            busy = false;
                            inlineError = 'Activation failed: $e';
                          });
                        }
                      },
                child: busy
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Activate & Sign In'),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _showMfaChallengeDialog({
    required String userId,
    required String mfaToken,
  }) async {
    final codeController = TextEditingController();
    String? inlineError;
    bool verifying = false;

    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Two-Factor Verification'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Enter the 6-digit code from your authenticator app.',
                style: TextStyle(fontSize: 13),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: codeController,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: InputDecoration(
                  hintText: '000000',
                  border: const OutlineInputBorder(),
                  errorText: inlineError,
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: verifying ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: verifying
                  ? null
                  : () async {
                      final code = codeController.text.trim();
                      if (code.length < 6) {
                        setDialogState(
                          () => inlineError = 'Enter a 6-digit TOTP code.',
                        );
                        return;
                      }
                      setDialogState(() {
                        verifying = true;
                        inlineError = null;
                      });
                      try {
                        final authResp = await SuiteServices.instance.users
                            .verifyMfaChallenge(
                          userId: userId,
                          code: code,
                          mfaToken: mfaToken,
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        await _completeAuthenticatedNavigation(authResp);
                      } on ApiException catch (e) {
                        setDialogState(() {
                          verifying = false;
                          inlineError = e.message;
                        });
                      } catch (e) {
                        setDialogState(() {
                          verifying = false;
                          inlineError = 'Verification failed: $e';
                        });
                      }
                    },
              child: verifying
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Text('Verify'),
            ),
          ],
        ),
      ),
    );
    codeController.dispose();
  }

  Future<void> _handleLogin() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() {
        _errorMsg = 'Enter your email and password.';
        _showVerifyAction = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMsg = null;
      _showVerifyAction = false;
    });
    try {
      final resp = await SuiteServices.instance.users.login(
        email,
        password,
        tenantId: SessionContext.instance.tenantId,
        tenantSlug: SessionContext.instance.tenantSlug,
      );
      if (resp['mfa_required'] == true) {
        if (!mounted) return;
        await _showMfaChallengeDialog(
          userId: (resp['user_id'] ?? '').toString(),
          mfaToken: (resp['mfa_token'] ?? '').toString(),
        );
        return;
      }
      await _completeAuthenticatedNavigation(resp);
    } on ApiException catch (e) {
      if (!mounted) return;
      final isUnverified = e.statusCode == 403 &&
          e.message.toLowerCase().contains('verify');
      setState(() {
        _errorMsg = e.message;
        _showVerifyAction = isUnverified;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _errorMsg = 'Invalid credentials. Please try again.';
        _showVerifyAction = false;
      });
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _handleSendPhoneOtp() async {
    final phone = _phoneController.text.trim();
    if (phone.isEmpty) {
      setState(() {
        _errorMsg = 'Enter your phone number first.';
        _showVerifyAction = false;
      });
      return;
    }
    setState(() {
      _otpBusy = true;
      _errorMsg = null;
    });
    try {
      await SuiteServices.instance.users.sendPhoneOtp(phone);
      if (!mounted) return;
      setState(() {
        _otpSent = true;
        _phoneVerified = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('SMS verification code sent.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _errorMsg = e.message);
    } catch (e) {
      if (!mounted) return;
      setState(() => _errorMsg = 'Could not send OTP: $e');
    } finally {
      if (mounted) setState(() => _otpBusy = false);
    }
  }

  Future<void> _handleVerifyPhoneOtp() async {
    final phone = _phoneController.text.trim();
    final code = _otpController.text.trim();
    if (phone.isEmpty || code.length < 4) {
      setState(() => _errorMsg = 'Enter your phone number and 6-digit SMS code.');
      return;
    }
    setState(() {
      _otpBusy = true;
      _errorMsg = null;
    });
    try {
      await SuiteServices.instance.users.verifyPhoneOtp(phone: phone, code: code);
      if (!mounted) return;
      setState(() => _phoneVerified = true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Phone verified! Continue with Email or Create Account.'),
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _errorMsg = e.message);
    } catch (e) {
      if (!mounted) return;
      setState(() => _errorMsg = 'OTP verification failed: $e');
    } finally {
      if (mounted) setState(() => _otpBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthGradientScaffold(
      child: _buildAuthForm(context),
    );
  }

  Widget _buildAuthForm(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Sign In',
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary,
            letterSpacing: -0.4,
          ),
        ),
        const SizedBox(height: 18),

        // Email / Phone Pill Switcher
        Container(
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: const Color(0xFFF1F5F9),
            borderRadius: BorderRadius.circular(999),
          ),
          child: Row(
            children: [
              Expanded(
                child: _buildModeChip(
                  label: 'Email',
                  selected: !_usePhoneOtp,
                  onTap: () => setState(() {
                    _usePhoneOtp = false;
                    _errorMsg = null;
                  }),
                ),
              ),
              Expanded(
                child: _buildModeChip(
                  label: 'Phone',
                  selected: _usePhoneOtp,
                  onTap: () => setState(() {
                    _usePhoneOtp = true;
                    _errorMsg = null;
                  }),
                ),
              ),
            ],
          ),
        ),

        if (_errorMsg != null) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF2F2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFFECACA)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    _errorMsg!,
                    style: const TextStyle(
                      fontSize: 12,
                      color: Color(0xFFB91C1C),
                    ),
                  ),
                ),
                if (_showVerifyAction)
                  TextButton(
                    onPressed: () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => VerifyEmailPage(
                            email: _emailController.text.trim(),
                            password: _passwordController.text,
                          ),
                        ),
                      );
                    },
                    child: const Text('Verify'),
                  ),
              ],
            ),
          ),
        ],

        const SizedBox(height: 18),

        if (!_usePhoneOtp) ...[
          TextField(
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
            decoration: authInputDecoration(
              hint: 'Email or Admission No.',
              icon: Icons.mail_outline_rounded,
            ),
          ),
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
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: GestureDetector(
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ForgotPasswordPage()),
              ),
              child: const Text(
                'Forgot password?',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF146EF5),
                ),
              ),
            ),
          ),
        ] else ...[
          TextField(
            controller: _phoneController,
            keyboardType: TextInputType.phone,
            decoration: authInputDecoration(
              hint: '+234 803 000 0000',
              icon: Icons.phone_outlined,
            ),
          ),
          if (_otpSent) ...[
            const SizedBox(height: 14),
            TextField(
              controller: _otpController,
              keyboardType: TextInputType.number,
              decoration: authInputDecoration(
                hint: '6-digit SMS code',
                icon: Icons.sms_outlined,
              ),
            ),
          ] else if (_phoneVerified) ...[
            const SizedBox(height: 10),
            const Text(
              'Phone verified.',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.success,
              ),
            ),
          ],
        ],

        const SizedBox(height: 22),

        AuthGradientButton(
          label: !_usePhoneOtp
              ? 'Sign In'
              : (_otpSent ? 'Verify Code' : 'Send Code'),
          loading: _isLoading || _otpBusy,
          onPressed: !_usePhoneOtp
              ? _handleLogin
              : (_otpSent ? _handleVerifyPhoneOtp : _handleSendPhoneOtp),
        ),

        const SizedBox(height: 14),
        Center(
          child: TextButton.icon(
            onPressed: _isLoading ? null : _showInviteCodeDialog,
            icon: const Icon(
              Icons.confirmation_number_outlined,
              size: 18,
              color: Color(0xFF146EF5),
            ),
            label: const Text(
              'Have a School Invite Code? Activate Account',
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: Color(0xFF146EF5),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text(
              'New here? ',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
            GestureDetector(
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const SignUpPage()),
              ),
              child: const Text(
                'Create Account',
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
    );
  }

  Widget _buildModeChip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
          boxShadow: selected
              ? [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.05),
                    blurRadius: 4,
                    offset: const Offset(0, 1),
                  ),
                ]
              : null,
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: selected ? AppColors.navy : AppColors.textSecondary,
          ),
        ),
      ),
    );
  }
}
