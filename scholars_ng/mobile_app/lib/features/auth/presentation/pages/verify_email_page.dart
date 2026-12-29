import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';
import '../../../tutors/presentation/pages/tutor_onboarding_page.dart';
import '../widgets/auth_chrome.dart';
import 'parent_onboarding_page.dart';
import 'school_onboarding_page.dart';

/// Verifies a new user's 6-digit email OTP (`POST /api/v1/auth/verify-email`),
/// logs in, and routes to the selected onboarding track.
class VerifyEmailPage extends StatefulWidget {
  final String email;
  final String? password;
  final String onboardingTrack;
  final String? tenantId;
  final String? tenantSlug;
  final String? requestedRole;
  final String? referralCode;

  const VerifyEmailPage({
    super.key,
    required this.email,
    this.password,
    this.onboardingTrack = 'student',
    this.tenantId,
    this.tenantSlug,
    this.requestedRole,
    this.referralCode,
  });

  @override
  State<VerifyEmailPage> createState() => _VerifyEmailPageState();
}

class _VerifyEmailPageState extends State<VerifyEmailPage> {
  final TextEditingController _otpController = TextEditingController();
  bool _verifying = false;

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }

  Future<void> _verifyAndContinue() async {
    final otp = _otpController.text.trim();
    if (otp.length < 4) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter the verification code from your email.')),
      );
      return;
    }

    setState(() => _verifying = true);
    try {
      await SuiteServices.instance.users.verifyEmail(otp);
      if (!mounted) return;

      final pwd = widget.password;
      if (pwd == null || pwd.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Email verified! You can now sign in.')),
        );
        Navigator.pop(context);
        return;
      }

      final loginResp = await SuiteServices.instance.users.login(
        widget.email,
        pwd,
        tenantId: widget.tenantId,
        tenantSlug: widget.tenantSlug,
      );
      SessionContext.instance.hydrateFromAuthResponse(
        loginResp,
        fallbackRole: SuiteRole.fromString(widget.requestedRole ?? 'Student'),
      );
      await EntitlementService.instance.refreshTenantModules();

      if (widget.tenantId != null &&
          widget.tenantId!.isNotEmpty &&
          widget.requestedRole != null &&
          widget.requestedRole!.isNotEmpty &&
          widget.requestedRole!.toLowerCase() != 'student') {
        try {
          await SuiteServices.instance.users.assignTenantRole(
            widget.tenantId!,
            userId: SessionContext.instance.userId,
            role: widget.requestedRole!.toLowerCase(),
          );
          SessionContext.instance
              .switchRole(SuiteRole.fromString(widget.requestedRole!));
        } catch (_) {}
      }

      if (!mounted) return;
      switch (widget.onboardingTrack) {
        case 'create_school':
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute(
              builder: (_) => SchoolOnboardingPage(
                initialReferralCode: widget.referralCode,
              ),
            ),
            (route) => false,
          );
          break;
        case 'parent':
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute(builder: (_) => const ParentOnboardingPage()),
            (route) => false,
          );
          break;
        case 'tutor':
          SessionContext.instance.switchRole(SuiteRole.tutor);
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute(builder: (_) => const DashboardPage(role: 'Tutor')),
            (route) => false,
          );
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const TutorOnboardingPage()),
          );
          break;
        default:
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute(
              builder: (_) =>
                  DashboardPage(role: SessionContext.instance.role.label),
            ),
            (route) => false,
          );
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Verification failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthGradientScaffold(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Verify Email',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary,
              letterSpacing: -0.4,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Enter the 6-digit code sent to ${widget.email}.',
            style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
          ),
          const SizedBox(height: 20),
          TextField(
            controller: _otpController,
            keyboardType: TextInputType.number,
            maxLength: 8,
            decoration: authInputDecoration(
              hint: '123456',
              label: 'Verification Code',
              icon: Icons.mark_email_read_outlined,
            ),
          ),
          const SizedBox(height: 18),
          AuthGradientButton(
            label: 'Verify & Continue',
            loading: _verifying,
            onPressed: _verifyAndContinue,
          ),
        ],
      ),
    );
  }
}
