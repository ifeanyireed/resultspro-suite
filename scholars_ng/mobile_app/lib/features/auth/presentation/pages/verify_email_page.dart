import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';
import '../../../tutors/presentation/pages/tutor_onboarding_page.dart';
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
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Verify Your Email',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.mark_email_read_outlined,
                      size: 40, color: AppColors.skyBlue),
                  const SizedBox(height: 12),
                  Text(
                    'We sent a verification code to ${widget.email}',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Enter the 6-digit code from your inbox to activate your account.',
                    style: TextStyle(
                      fontSize: 13,
                      color: AppColors.darkBlue.withValues(alpha: 0.65),
                    ),
                  ),
                  const SizedBox(height: 20),
                  TextField(
                    controller: _otpController,
                    keyboardType: TextInputType.number,
                    maxLength: 8,
                    decoration: const InputDecoration(
                      labelText: 'Email Verification Code',
                      hintText: '123456',
                      border: OutlineInputBorder(),
                    ),
                  ),
                ],
              ),
            ),
            const Spacer(),
            SizedBox(
              width: double.infinity,
              height: 54,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.skyBlue,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                onPressed: _verifying ? null : _verifyAndContinue,
                child: _verifying
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.5,
                          color: Colors.white,
                        ),
                      )
                    : const Text(
                        'Verify & Continue',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w800),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
