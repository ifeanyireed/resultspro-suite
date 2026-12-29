import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';
import '../widgets/auth_chrome.dart';

/// Parent onboarding flow: optionally link a school and link children/wards
/// via `POST /api/v1/family/relationships`.
class ParentOnboardingPage extends StatefulWidget {
  const ParentOnboardingPage({super.key});

  @override
  State<ParentOnboardingPage> createState() => _ParentOnboardingPageState();
}

class _ParentOnboardingPageState extends State<ParentOnboardingPage> {
  final _schoolCtrl = TextEditingController();
  final _childIdCtrl = TextEditingController();
  String _relationshipType = 'guardian';
  bool _emergencyContact = true;
  bool _busy = false;
  String? _linkedSchoolName;
  final List<Map<String, String>> _linkedWards = [];

  @override
  void dispose() {
    _schoolCtrl.dispose();
    _childIdCtrl.dispose();
    super.dispose();
  }

  Future<void> _linkSchool() async {
    final domain = _schoolCtrl.text.trim();
    if (domain.isEmpty) return;
    setState(() => _busy = true);
    try {
      final resp = await SuiteServices.instance.users.resolveTenant(domain);
      final data = resp['data'] is Map<String, dynamic>
          ? resp['data'] as Map<String, dynamic>
          : resp;
      final tId = (data['id'] ?? data['tenant_id'] ?? '').toString();
      final tSlug = (data['slug'] ?? domain).toString();
      final tName = (data['name'] ?? tSlug).toString();
      if (tId.isNotEmpty) {
        if (SessionContext.instance.userId.isNotEmpty) {
          await SuiteServices.instance.users.assignTenantRole(
            tId,
            userId: SessionContext.instance.userId,
            role: 'parent',
          );
        }
        await SessionContext.instance.switchTenant(
          TenantMembership(
            tenantId: tId,
            tenantSlug: tSlug,
            role: 'parent',
            tenantName: tName,
          ),
        );
        await EntitlementService.instance.refreshTenantModules();
        if (mounted) setState(() => _linkedSchoolName = tName);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('School lookup failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _addWard() async {
    final childId = _childIdCtrl.text.trim();
    if (childId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter your child’s Student ID or User ID.')),
      );
      return;
    }
    setState(() => _busy = true);
    try {
      await SuiteServices.instance.users.linkFamilyWard(
        parentUserId: SessionContext.instance.userId,
        childUserId: childId,
        relationshipType: _relationshipType,
        isEmergencyContact: _emergencyContact,
      );
      if (!mounted) return;
      setState(() {
        _linkedWards.add({'id': childId, 'relation': _relationshipType});
        _childIdCtrl.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ward linked to your family profile!')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not link ward: $e')),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _finish() {
    SessionContext.instance.switchRole(SuiteRole.parent);
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const DashboardPage(role: 'Parent')),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    return AuthGradientScaffold(
      headerTrailing: TextButton(
        onPressed: _finish,
        child: const Text(
          'Skip',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Link Your Wards',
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
                  controller: _schoolCtrl,
                  decoration: authInputDecoration(
                    hint: 'e.g. greenwood.scholars.ng',
                    label: 'School (Optional)',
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
                onPressed: _busy ? null : _linkSchool,
                child: const Text(
                  'Link',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          if (_linkedSchoolName != null) ...[
            const SizedBox(height: 8),
            Text(
              'Linked: $_linkedSchoolName',
              style: const TextStyle(
                color: AppColors.success,
                fontWeight: FontWeight.w700,
                fontSize: 12,
              ),
            ),
          ],
          const SizedBox(height: 18),
          TextField(
            controller: _childIdCtrl,
            decoration: authInputDecoration(
              hint: 'Child User ID or Admission Code',
              icon: Icons.badge_outlined,
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _relationshipType,
            decoration: authInputDecoration(
              hint: 'Relationship',
              label: 'Relationship',
              icon: Icons.family_restroom_outlined,
            ),
            items: const [
              DropdownMenuItem(value: 'mother', child: Text('Mother')),
              DropdownMenuItem(value: 'father', child: Text('Father')),
              DropdownMenuItem(value: 'guardian', child: Text('Guardian')),
              DropdownMenuItem(value: 'sponsor', child: Text('Sponsor')),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _relationshipType = v);
            },
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text(
              'Emergency Contact',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
            value: _emergencyContact,
            onChanged: (v) => setState(() => _emergencyContact = v),
          ),
          OutlinedButton.icon(
            onPressed: _busy ? null : _addWard,
            style: OutlinedButton.styleFrom(shape: const StadiumBorder()),
            icon: const Icon(Icons.person_add_outlined, size: 18),
            label: const Text('Link Ward'),
          ),
          if (_linkedWards.isNotEmpty) ...[
            const SizedBox(height: 12),
            ..._linkedWards.map(
              (w) => Card(
                child: ListTile(
                  leading: const Icon(Icons.check_circle, color: Colors.green),
                  title: Text('Ward ID: ${w['id']}'),
                  subtitle: Text('Relationship: ${w['relation']}'),
                ),
              ),
            ),
          ],
          const SizedBox(height: 24),
          AuthGradientButton(
            label: 'Continue',
            onPressed: _finish,
          ),
        ],
      ),
    );
  }
}
