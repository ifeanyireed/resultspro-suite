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

/// Allows signed-in users to join an existing school workspace via subdomain/slug
/// or CampusPRO invite code (`MOB-*` / `SCH-*`).
class JoinSchoolPage extends StatefulWidget {
  const JoinSchoolPage({super.key});

  @override
  State<JoinSchoolPage> createState() => _JoinSchoolPageState();
}

class _JoinSchoolPageState extends State<JoinSchoolPage> {
  final _domainCtrl = TextEditingController();
  final _inviteCodeCtrl = TextEditingController();
  String _selectedRole = 'student';
  bool _busy = false;
  String? _resolvedId;
  String? _resolvedSlug;
  String? _resolvedName;

  @override
  void dispose() {
    _domainCtrl.dispose();
    _inviteCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _lookupSchool() async {
    final domain = _domainCtrl.text.trim();
    if (domain.isEmpty) return;
    setState(() => _busy = true);
    try {
      final resp = await SuiteServices.instance.users.resolveTenant(domain);
      final data = resp['data'] is Map<String, dynamic>
          ? resp['data'] as Map<String, dynamic>
          : resp;
      final id = (data['id'] ?? data['tenant_id'] ?? '').toString();
      if (id.isEmpty) throw ApiException(404, 'School not found');
      if (!mounted) return;
      setState(() {
        _resolvedId = id;
        _resolvedSlug = (data['slug'] ?? domain).toString();
        _resolvedName = (data['name'] ?? _resolvedSlug).toString();
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Lookup failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _joinSchool() async {
    final inviteCode = _inviteCodeCtrl.text.trim();
    if (inviteCode.isNotEmpty) {
      setState(() => _busy = true);
      try {
        final resp = await SuiteServices.instance.users.redeemMobileInvite(
          inviteCode: inviteCode,
          devicePlatform: 'ResultsPro Mobile',
        );
        SessionContext.instance.hydrateFromAuthResponse(resp);
        await EntitlementService.instance.refreshTenantModules();
        unawaited(PushNotificationService.instance.syncDeviceToken());
        if (!mounted) return;
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute(
            builder: (_) =>
                DashboardPage(role: SessionContext.instance.role.label),
          ),
          (route) => false,
        );
        return;
      } on ApiException catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.message)));
        return;
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Invite redemption failed: $e')));
        return;
      } finally {
        if (mounted) setState(() => _busy = false);
      }
    }

    if (_resolvedId == null || _resolvedId!.isEmpty) {
      await _lookupSchool();
      if (_resolvedId == null || _resolvedId!.isEmpty) return;
    }

    setState(() => _busy = true);
    try {
      if (SessionContext.instance.userId.isNotEmpty) {
        await SuiteServices.instance.users.assignTenantRole(
          _resolvedId!,
          userId: SessionContext.instance.userId,
          role: _selectedRole,
        );
      }
      final membership = TenantMembership(
        tenantId: _resolvedId!,
        tenantSlug: _resolvedSlug ?? _domainCtrl.text.trim(),
        role: _selectedRole,
        tenantName: _resolvedName ?? '',
      );
      final updated = [
        membership,
        ...SessionContext.instance.memberships
            .where((m) => m.tenantId != membership.tenantId),
      ];
      SessionContext.instance.updateSession(memberships: updated);
      await SessionContext.instance.switchTenant(membership);
      await EntitlementService.instance.refreshTenantModules();
      if (!mounted) return;
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(
          builder: (_) =>
              DashboardPage(role: SessionContext.instance.role.label),
        ),
        (route) => false,
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not join school: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthGradientScaffold(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Join a School',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary,
              letterSpacing: -0.4,
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _domainCtrl,
                  decoration: authInputDecoration(
                    hint: 'e.g. greenwood.scholars.ng',
                    label: 'School Subdomain or Slug',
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
                    horizontal: 14,
                    vertical: 16,
                  ),
                  shape: const StadiumBorder(),
                ),
                onPressed: _busy ? null : _lookupSchool,
                child: const Text(
                  'Find',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          if (_resolvedName != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.green.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                'Found: $_resolvedName',
                style: const TextStyle(
                  color: Colors.green,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ],
          const SizedBox(height: 14),
          TextField(
            controller: _inviteCodeCtrl,
            decoration: authInputDecoration(
              hint: 'e.g. MOB-PRN-...',
              label: 'Mobile Invite Code (Optional)',
              icon: Icons.confirmation_number_outlined,
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: const [
              ('student', 'Student'),
              ('parent', 'Parent'),
              ('teacher', 'Teacher'),
              ('driver', 'Driver'),
            ].map((item) {
              final selected = _selectedRole == item.$1;
              return ChoiceChip(
                label: Text(item.$2),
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
                onSelected: (_) => setState(() => _selectedRole = item.$1),
              );
            }).toList(),
          ),
          const SizedBox(height: 24),
          AuthGradientButton(
            label: 'Join Workspace',
            loading: _busy,
            onPressed: _joinSchool,
          ),
        ],
      ),
    );
  }
}
