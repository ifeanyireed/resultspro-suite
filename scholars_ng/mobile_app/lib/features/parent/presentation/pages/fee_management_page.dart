import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/notifications/push_notification_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class FeeManagementPage extends StatefulWidget {
  final bool isTab;
  const FeeManagementPage({super.key, this.isTab = false});

  @override
  State<FeeManagementPage> createState() => _FeeManagementPageState();
}

class _FeeManagementPageState extends State<FeeManagementPage> {
  bool _isNaira = true;
  bool _loading = false;
  bool _paying = false;

  List<Map<String, dynamic>> _invoices = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadFees();
    }
  }

  Future<void> _loadFees() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getFees();
      final raw = resp['invoices'] ?? resp['fees'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _invoices = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final statusStr = (m['status'] ?? 'pending').toString();
            final isPending = statusStr.toLowerCase() != 'paid';
            return {
              'id': (m['id'] ?? '').toString(),
              'title': (m['title'] ?? m['description'] ?? 'School Fee').toString(),
              'student': (m['student_name'] ?? 'Student').toString(),
              'amount':
                  (m['balance_due'] ?? m['amount'] as num?)?.toDouble() ?? 0.0,
              'status': statusStr,
              'pending': isPending,
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  double get _outstandingTotal => _invoices
      .where((i) => i['pending'] == true)
      .fold(0.0, (sum, i) => sum + ((i['amount'] as num?)?.toDouble() ?? 0.0));

  String _formatAmount(double ngnAmount) {
    final display = _isNaira ? ngnAmount : (ngnAmount / 1500.0);
    final formatted = (_isNaira ? display.toStringAsFixed(0) : display.toStringAsFixed(2))
        .replaceAllMapped(RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
    return _isNaira ? '₦$formatted' : '\$$formatted';
  }

  Future<void> _initiateCheckout() async {
    final amount = _outstandingTotal;
    if (amount <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No pending balance to pay.')),
      );
      return;
    }

    setState(() => _paying = true);
    try {
      final resp = await SuiteServices.instance.users.createCheckoutSession({
        'app_module': 'CAMPUSPRO',
        'tenant_id': SessionContext.instance.tenantId,
        'amount': amount.round(),
        'currency': 'NGN',
      });
      final data = resp['data'] is Map<String, dynamic>
          ? resp['data'] as Map<String, dynamic>
          : resp;
      final reference = (data['reference'] ?? '').toString();
      final authUrl = (data['authorization_url'] ?? '').toString();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Checkout Ready'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Amount: ${_formatAmount(amount)}'),
              if (reference.isNotEmpty) Text('Reference: $reference'),
              if (authUrl.isNotEmpty) ...[
                const SizedBox(height: 8),
                SelectableText(authUrl, style: const TextStyle(fontSize: 12)),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Close'),
            ),
            if (authUrl.isNotEmpty)
              OutlinedButton(
                onPressed: () async {
                  final uri = Uri.tryParse(authUrl);
                  if (uri != null) {
                    await launchUrl(uri, mode: LaunchMode.externalApplication);
                  }
                },
                child: const Text('Open Checkout'),
              ),
            if (reference.isNotEmpty)
              ElevatedButton(
                onPressed: () async {
                  Navigator.pop(ctx);
                  try {
                    await SuiteServices.instance.users
                        .verifyCheckoutSession(reference);
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Payment verified!')),
                    );
                    await _loadFees();
                  } on ApiException catch (e) {
                    if (!mounted) return;
                    ScaffoldMessenger.of(context)
                        .showSnackBar(SnackBar(content: Text(e.message)));
                  }
                },
                child: const Text('Verify Payment'),
              ),
          ],
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Checkout failed: $e')));
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  Future<void> _scheduleFeeReminder(Map<String, dynamic> inv) async {
    final title = 'Pay ${(inv['title'] ?? 'School Fee').toString()}';
    final amountStr =
        _formatAmount(((inv['amount'] as num?) ?? 0).toDouble());
    final body = '${inv['student'] ?? 'Student'} · $amountStr';
    final remindAt = DateTime.now().add(const Duration(days: 1));
    final scheduled =
        DateTime(remindAt.year, remindAt.month, remindAt.day, 9, 0);
    String reminderId = 'fee_${inv['id'] ?? title.hashCode}';

    try {
      final resp = await SuiteServices.instance.users.createReminder({
        'tenant_id': SessionContext.instance.tenantId,
        'category': 'FEE_PAYMENT',
        'title': title,
        'notes': body,
        'remind_at': scheduled.toUtc().toIso8601String(),
        'reference_id': (inv['id'] ?? '').toString(),
      });
      if (resp['reminder'] is Map && resp['reminder']['id'] != null) {
        reminderId = resp['reminder']['id'].toString();
      }
    } catch (_) {}

    await PushNotificationService.instance.scheduleLocalReminder(
      reminderId: reminderId,
      title: title,
      body: body,
      scheduledAt: scheduled,
      category: 'FEE_PAYMENT',
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Fee reminder scheduled for tomorrow 9:00 AM.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final pendingList = _invoices.where((i) => i['pending'] == true).toList();
    final paidList = _invoices.where((i) => i['pending'] != true).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Fee Management',
        showBack: !widget.isTab,
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16.0),
            child: Center(
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border:
                      Border.all(color: AppColors.darkBlue.withOpacity(0.1)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    GestureDetector(
                      onTap: () => setState(() => _isNaira = false),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: !_isNaira
                              ? AppColors.skyBlue
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '\$',
                          style: TextStyle(
                            color: !_isNaira ? Colors.white : AppColors.darkBlue,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                    GestureDetector(
                      onTap: () => setState(() => _isNaira = true),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color:
                              _isNaira ? AppColors.skyBlue : Colors.transparent,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '₦',
                          style: TextStyle(
                            color: _isNaira ? Colors.white : AppColors.darkBlue,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [AppColors.skyBlue, Color(0xFF0052CC)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(24),
                      boxShadow: [
                        BoxShadow(
                            color: AppColors.skyBlue.withOpacity(0.3),
                            blurRadius: 20,
                            offset: const Offset(0, 10)),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Total Outstanding Balance',
                            style: TextStyle(
                                color: Colors.white.withOpacity(0.8),
                                fontSize: 14,
                                fontWeight: FontWeight.bold)),
                        const SizedBox(height: 8),
                        Text(_formatAmount(_outstandingTotal),
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 36,
                                fontWeight: FontWeight.w900)),
                        const SizedBox(height: 24),
                        SizedBox(
                          width: double.infinity,
                          height: 50,
                          child: ElevatedButton(
                            onPressed: _paying ? null : _initiateCheckout,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.white,
                              foregroundColor: AppColors.skyBlue,
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(16)),
                            ),
                            child: _paying
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : const Text('Pay Now',
                                    style: TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.bold)),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 32),
                  const Text('Pending Invoices',
                      style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 16),
                  if (pendingList.isEmpty)
                    const Text('All invoices are settled.')
                  else
                    ...pendingList.map((inv) => Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _buildInvoiceCard(
                            inv['title'] as String,
                            inv['student'] as String,
                            _formatAmount(
                                (inv['amount'] as num).toDouble()),
                            inv['status'] as String,
                            true,
                            onRemind: () => _scheduleFeeReminder(inv),
                          ),
                        )),
                  const SizedBox(height: 24),
                  const Text('Payment History',
                      style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 16),
                  ...paidList.map((inv) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: _buildInvoiceCard(
                          inv['title'] as String,
                          inv['student'] as String,
                          _formatAmount((inv['amount'] as num).toDouble()),
                          inv['status'] as String,
                          false,
                        ),
                      )),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInvoiceCard(
      String title, String student, String amount, String status, bool isPending,
      {VoidCallback? onRemind}) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
            color:
                isPending ? Colors.orange.withOpacity(0.3) : Colors.transparent,
            width: 1.5),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withOpacity(0.02),
              blurRadius: 10,
              offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isPending
                  ? Colors.orange.withOpacity(0.1)
                  : Colors.green.withOpacity(0.1),
              shape: BoxShape.circle,
            ),
            child: Icon(
                isPending
                    ? Icons.receipt_long_outlined
                    : Icons.check_circle_outline,
                color: isPending ? Colors.orange : Colors.green,
                size: 24),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 4),
                Text('$student • $status',
                    style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
          Text(amount,
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue)),
          if (onRemind != null) ...[
            const SizedBox(width: 4),
            IconButton(
              tooltip: 'Remind Me',
              icon: const Icon(
                Icons.alarm_add_outlined,
                color: AppColors.skyBlue,
                size: 20,
              ),
              onPressed: onRemind,
            ),
          ],
        ],
      ),
    );
  }
}
