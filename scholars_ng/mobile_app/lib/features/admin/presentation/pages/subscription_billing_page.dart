import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class SubscriptionBillingPage extends StatefulWidget {
  const SubscriptionBillingPage({super.key});

  @override
  State<SubscriptionBillingPage> createState() => _SubscriptionBillingPageState();
}

class _SubscriptionBillingPageState extends State<SubscriptionBillingPage> {
  String _planName = 'ResultsPro Enterprise';
  String _status = 'ACTIVE';
  int _studentsUsed = 0;
  int _studentsLimit = 0;
  List<Map<String, dynamic>> _invoices = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated &&
        SessionContext.instance.tenantId.isNotEmpty) {
      _loadSubscription();
    }
  }

  Future<void> _loadSubscription() async {
    await EntitlementService.instance.refreshTenantModules();
    try {
      final resp = await SuiteServices.instance.users
          .getTenantSubscription(SessionContext.instance.tenantId);
      final usage = resp['usage'] is Map<String, dynamic>
          ? resp['usage'] as Map<String, dynamic>
          : const <String, dynamic>{};
      final students = usage['students'] is Map<String, dynamic>
          ? usage['students'] as Map<String, dynamic>
          : const <String, dynamic>{};
      final rawInvoices = resp['invoices'];
      if (!mounted) return;
      setState(() {
        final plan = (resp['plan_name'] ?? '').toString();
        if (plan.isNotEmpty) _planName = plan;
        final status = (resp['status'] ?? '').toString();
        if (status.isNotEmpty) _status = status;
        _studentsUsed = (students['used'] as num?)?.toInt() ?? _studentsUsed;
        _studentsLimit = (students['limit'] as num?)?.toInt() ?? _studentsLimit;
        if (rawInvoices is List) {
          _invoices = rawInvoices
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Subscription & Billing',
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Current Plan Card
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [AppColors.darkBlue, Color(0xFF1A237E)]),
                borderRadius: BorderRadius.circular(24),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Active Product', style: TextStyle(color: Colors.white70, fontSize: 13, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  Text(_planName, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Usage: $_studentsUsed / $_studentsLimit Students', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                      Text('Status: $_status', style: TextStyle(color: AppColors.skyBlue.withOpacity(0.8), fontSize: 12, fontWeight: FontWeight.bold)),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),
            const Text('Modules Active', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.darkBlue)),
            const SizedBox(height: 16),
            _buildModuleTile('CampusPRO', SessionContext.instance.hasModule('CAMPUSPRO')),
            _buildModuleTile('ClassroomPRO', SessionContext.instance.hasModule('CLASSROOMPRO')),
            _buildModuleTile('ResultsPRO', SessionContext.instance.hasModule('RESULTSPRO')),
            _buildModuleTile('TutorsPRO', SessionContext.instance.hasModule('TUTORSPRO')),
            _buildModuleTile('ExamsPRO', SessionContext.instance.hasModule('EXAMSPRO')),
            const SizedBox(height: 32),
            const Text('Recent Invoices', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.darkBlue)),
            const SizedBox(height: 16),
            if (_invoices.isEmpty)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Text(
                  'No subscription invoices recorded for this billing period yet.',
                  style: TextStyle(fontSize: 13, color: Colors.grey),
                ),
              )
            else
              ..._invoices.map(
                (inv) => _buildInvoiceTile(
                  (inv['invoice_number'] ?? inv['id'] ?? 'INV').toString(),
                  (inv['date'] ?? inv['created_at'] ?? 'Active').toString(),
                  '₦${inv['amount'] ?? 0}',
                  (inv['status'] ?? 'Paid').toString(),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildModuleTile(String title, bool isActive) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(title, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.darkBlue)),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                isActive ? 'Active' : 'Disabled',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: isActive ? Colors.green : Colors.grey,
                ),
              ),
              const SizedBox(width: 6),
              Icon(
                isActive ? Icons.check_circle : Icons.lock_outline,
                color: isActive ? Colors.green : Colors.grey,
                size: 20,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildInvoiceTile(String id, String date, String amount, String status) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(id, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.darkBlue)),
            Text(date, style: TextStyle(fontSize: 12, color: AppColors.darkBlue.withOpacity(0.5))),
          ]),
          Text(amount, style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.darkBlue)),
        ],
      ),
    );
  }
}
