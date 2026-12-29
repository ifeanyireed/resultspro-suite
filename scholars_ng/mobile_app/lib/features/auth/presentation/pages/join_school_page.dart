import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';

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
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Join a School',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _domainCtrl,
                  decoration: const InputDecoration(
                    labelText: 'School Subdomain or Slug',
                    hintText: 'e.g. greenwood.scholars.ng',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                onPressed: _busy ? null : _lookupSchool,
                child: const Text('Lookup'),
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
                    color: Colors.green, fontWeight: FontWeight.w800),
              ),
            ),
          ],
          const SizedBox(height: 14),
          TextField(
            controller: _inviteCodeCtrl,
            decoration: const InputDecoration(
              labelText: 'Mobile Invite Code (Optional, e.g. MOB-PRN-...)',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 14),
          DropdownButtonFormField<String>(
            value: _selectedRole,
            decoration: const InputDecoration(
              labelText: 'My Role at This School',
              filled: true,
              fillColor: Colors.white,
            ),
            items: const [
              DropdownMenuItem(value: 'student', child: Text('Student')),
              DropdownMenuItem(value: 'parent', child: Text('Parent')),
              DropdownMenuItem(value: 'teacher', child: Text('Teacher')),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _selectedRole = v);
            },
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 52,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.skyBlue,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14)),
              ),
              onPressed: _busy ? null : _joinSchool,
              child: _busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white),
                    )
                  : const Text(
                      'Join School Workspace',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
