import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';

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
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Parent & Ward Setup',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
        actions: [
          TextButton(onPressed: _finish, child: const Text('Skip')),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Text(
            '1. Link Your Child’s School (Optional)',
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _schoolCtrl,
                  decoration: const InputDecoration(
                    hintText: 'e.g. greenwood.scholars.ng',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                onPressed: _busy ? null : _linkSchool,
                child: const Text('Link'),
              ),
            ],
          ),
          if (_linkedSchoolName != null) ...[
            const SizedBox(height: 8),
            Text(
              'Linked: $_linkedSchoolName',
              style: const TextStyle(
                  color: Colors.green, fontWeight: FontWeight.w700),
            ),
          ],
          const SizedBox(height: 24),
          const Text(
            '2. Link Children / Wards',
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _childIdCtrl,
            decoration: const InputDecoration(
              labelText: 'Child User ID / Admission Code',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _relationshipType,
            decoration: const InputDecoration(
              labelText: 'Relationship',
              filled: true,
              fillColor: Colors.white,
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
            title: const Text('Emergency Contact'),
            value: _emergencyContact,
            onChanged: (v) => setState(() => _emergencyContact = v),
          ),
          ElevatedButton.icon(
            onPressed: _busy ? null : _addWard,
            icon: const Icon(Icons.person_add_outlined),
            label: const Text('Link Ward'),
          ),
          if (_linkedWards.isNotEmpty) ...[
            const SizedBox(height: 16),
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
          const SizedBox(height: 28),
          SizedBox(
            height: 52,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.skyBlue,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14)),
              ),
              onPressed: _finish,
              child: const Text(
                'Continue to Parent Dashboard',
                style: TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
