import 'dart:convert';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/pages/dashboard_page.dart';

/// 3-step in-app School Creation Wizard (`POST /api/v1/tenants`).
class SchoolOnboardingPage extends StatefulWidget {
  final String? initialReferralCode;

  const SchoolOnboardingPage({super.key, this.initialReferralCode});

  @override
  State<SchoolOnboardingPage> createState() => _SchoolOnboardingPageState();
}

class _SchoolOnboardingPageState extends State<SchoolOnboardingPage> {
  int _step = 0;
  bool _slugEdited = false;
  bool _submitting = false;

  final _nameCtrl = TextEditingController();
  final _slugCtrl = TextEditingController();
  final _shortNameCtrl = TextEditingController();
  final _mottoCtrl = TextEditingController();
  final _stateCtrl = TextEditingController(text: 'Lagos');
  final _addressCtrl = TextEditingController();
  final _referralCodeCtrl = TextEditingController();

  String? _verifiedAgentName;
  String? _referralError;
  bool _verifyingRef = false;

  String _selectedPlan = 'FREE';
  final Set<String> _selectedModules = {
    'CAMPUSPRO',
    'CLASSROOMPRO',
    'RESULTSPRO',
    'TUTORSPRO',
    'EXAMSPRO',
  };

  @override
  void initState() {
    super.initState();
    final initial = widget.initialReferralCode?.trim() ?? '';
    if (initial.isNotEmpty) {
      _referralCodeCtrl.text = initial;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _slugCtrl.dispose();
    _shortNameCtrl.dispose();
    _mottoCtrl.dispose();
    _stateCtrl.dispose();
    _addressCtrl.dispose();
    _referralCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _verifyReferralCode() async {
    final code = _referralCodeCtrl.text.trim();
    if (code.isEmpty) {
      setState(() {
        _verifiedAgentName = null;
        _referralError = null;
      });
      return;
    }
    setState(() {
      _verifyingRef = true;
      _referralError = null;
    });
    try {
      final resp = await SuiteServices.instance.users.resolveReferralCode(code);
      if (!mounted) return;
      if (resp['valid'] == true) {
        setState(() {
          _verifiedAgentName = (resp['agent_name'] ?? 'ResultsPRO Partner').toString();
          _referralError = null;
        });
      } else {
        setState(() {
          _verifiedAgentName = null;
          _referralError = 'Referral code not found';
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _verifiedAgentName = null;
        _referralError = 'Could not verify referral code';
      });
    } finally {
      if (mounted) setState(() => _verifyingRef = false);
    }
  }

  String _toSlug(String input) => input
      .toLowerCase()
      .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
      .replaceAll(RegExp(r'^-|-$'), '');

  Future<void> _launchSchool() async {
    final name = _nameCtrl.text.trim();
    final slug = _toSlug(_slugCtrl.text.trim());
    if (name.isEmpty || slug.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('School name and subdomain slug are required.')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final resp = await SuiteServices.instance.users.createTenant({
        'name': name,
        'slug': slug,
        'short_name': _shortNameCtrl.text.trim(),
        'motto': _mottoCtrl.text.trim(),
        'state': _stateCtrl.text.trim(),
        'full_address': _addressCtrl.text.trim(),
        'subscription_tier': _selectedPlan,
        'enabled_modules': jsonEncode(_selectedModules.toList()),
        if (_referralCodeCtrl.text.trim().isNotEmpty)
          'referral_code': _referralCodeCtrl.text.trim(),
        if (SessionContext.instance.userId.isNotEmpty)
          'user_id': SessionContext.instance.userId,
        if (SessionContext.instance.email.isNotEmpty)
          'contact_email': SessionContext.instance.email,
        if (SessionContext.instance.fullName.isNotEmpty)
          'contact_person_name': SessionContext.instance.fullName,
      });

      final data = resp['tenant'] is Map<String, dynamic>
          ? resp['tenant'] as Map<String, dynamic>
          : (resp['data'] is Map<String, dynamic>
              ? resp['data'] as Map<String, dynamic>
              : resp);
      final tenantId = (data['id'] ?? data['tenant_id'] ?? slug).toString();
      final membership = TenantMembership(
        tenantId: tenantId,
        tenantSlug: slug,
        role: 'tenant-admin',
        tenantName: name,
      );

      final updatedMemberships = [
        membership,
        ...SessionContext.instance.memberships
            .where((m) => m.tenantId != tenantId),
      ];

      SessionContext.instance.updateSession(
        tenantId: tenantId,
        tenantSlug: slug,
        role: SuiteRole.schoolAdmin,
        enabledModules: Set<String>.from(_selectedModules),
        memberships: updatedMemberships,
      );
      await SessionContext.instance.persistToStorage();

      if (!mounted) return;
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(
          builder: (_) => const DashboardPage(role: 'School Admin'),
        ),
        (route) => false,
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not create school: $e')),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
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
          'Create School Portal',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Stepper(
        currentStep: _step,
        onStepContinue: () {
          if (_step < 2) {
            setState(() => _step++);
          } else if (!_submitting) {
            _launchSchool();
          }
        },
        onStepCancel: () {
          if (_step > 0) setState(() => _step--);
        },
        controlsBuilder: (ctx, details) => Padding(
          padding: const EdgeInsets.only(top: 16),
          child: Row(
            children: [
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.skyBlue,
                  foregroundColor: Colors.white,
                ),
                onPressed: _submitting ? null : details.onStepContinue,
                child: _submitting && _step == 2
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white),
                      )
                    : Text(_step == 2 ? 'Launch School' : 'Continue'),
              ),
              if (_step > 0) ...[
                const SizedBox(width: 12),
                TextButton(
                  onPressed: _submitting ? null : details.onStepCancel,
                  child: const Text('Back'),
                ),
              ],
            ],
          ),
        ),
        steps: [
          Step(
            title: const Text('School Identity'),
            isActive: _step >= 0,
            content: Column(
              children: [
                TextField(
                  controller: _nameCtrl,
                  onChanged: (v) {
                    if (!_slugEdited) _slugCtrl.text = _toSlug(v);
                  },
                  decoration: const InputDecoration(
                    labelText: 'School Name',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _slugCtrl,
                  onChanged: (_) => _slugEdited = true,
                  decoration: const InputDecoration(
                    labelText: 'Subdomain Slug',
                    suffixText: '.scholars.ng',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _shortNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Short Name / Acronym (Optional)',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _mottoCtrl,
                  decoration: const InputDecoration(
                    labelText: 'School Motto (Optional)',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _stateCtrl,
                  decoration: const InputDecoration(
                    labelText: 'State',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _addressCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Full Address',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                ),
              ],
            ),
          ),
          Step(
            title: const Text('Plan & Modules'),
            isActive: _step >= 1,
            content: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DropdownButtonFormField<String>(
                  value: _selectedPlan,
                  decoration: const InputDecoration(
                    labelText: 'Subscription Tier',
                    filled: true,
                    fillColor: Colors.white,
                  ),
                  items: const [
                    DropdownMenuItem(
                        value: 'FREE', child: Text('FREE (Up to 500 students)')),
                    DropdownMenuItem(
                        value: 'SCHOOL PRO', child: Text('SCHOOL PRO')),
                    DropdownMenuItem(
                        value: 'ENTERPRISE', child: Text('ENTERPRISE')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _selectedPlan = v);
                  },
                ),
                const SizedBox(height: 14),
                const Text('Enabled Modules',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    'CAMPUSPRO',
                    'CLASSROOMPRO',
                    'RESULTSPRO',
                    'TUTORSPRO',
                    'EXAMSPRO',
                  ].map((mod) {
                    final selected = _selectedModules.contains(mod);
                    return FilterChip(
                      label: Text(mod),
                      selected: selected,
                      selectedColor: AppColors.skyBlue.withValues(alpha: 0.2),
                      onSelected: (val) {
                        setState(() {
                          if (val) {
                            _selectedModules.add(mod);
                          } else if (_selectedModules.length > 1) {
                            _selectedModules.remove(mod);
                          }
                        });
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: _referralCodeCtrl,
                  onChanged: (_) {
                    if (_verifiedAgentName != null || _referralError != null) {
                      setState(() {
                        _verifiedAgentName = null;
                        _referralError = null;
                      });
                    }
                  },
                  decoration: InputDecoration(
                    labelText: 'Agent Referral Code (Optional)',
                    hintText: 'e.g. REF-AB12CD or john-doe',
                    filled: true,
                    fillColor: Colors.white,
                    suffixIcon: TextButton(
                      onPressed: _verifyingRef ? null : _verifyReferralCode,
                      child: _verifyingRef
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Verify'),
                    ),
                  ),
                ),
                if (_verifiedAgentName != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Referred by $_verifiedAgentName',
                    style: const TextStyle(
                      color: Color(0xFF059669),
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ] else if (_referralError != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    _referralError!,
                    style: const TextStyle(
                      color: Colors.redAccent,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ],
            ),
          ),
          Step(
            title: const Text('Review & Launch'),
            isActive: _step >= 2,
            content: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _nameCtrl.text.trim().isEmpty
                        ? 'School Name'
                        : _nameCtrl.text.trim(),
                    style: const TextStyle(
                        fontWeight: FontWeight.w900, fontSize: 16),
                  ),
                  const SizedBox(height: 4),
                  Text('Portal: ${_toSlug(_slugCtrl.text.trim())}.scholars.ng'),
                  Text('Plan: $_selectedPlan'),
                  Text('Modules: ${_selectedModules.join(', ')}'),
                  if (_referralCodeCtrl.text.trim().isNotEmpty)
                    Text(
                      'Agent Referral: ${_verifiedAgentName != null ? '$_verifiedAgentName (${_referralCodeCtrl.text.trim()})' : _referralCodeCtrl.text.trim()}',
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
