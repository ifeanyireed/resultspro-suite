import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-407: Tutor Earnings & Payouts (`service_tutorspro`).
class TutorEarningsPage extends StatefulWidget {
  final bool isTab;
  const TutorEarningsPage({super.key, this.isTab = false});

  @override
  State<TutorEarningsPage> createState() => _TutorEarningsPageState();
}

class _TutorEarningsPageState extends State<TutorEarningsPage> {
  int _availableBalance = 148500;
  int _completedHours = 27;
  int _pendingBalance = 22000;
  bool _requesting = false;
  List<Map<String, String>> _payouts = const [
    {
      'id': 'PAY-2026-11',
      'date': 'Nov 28, 2026',
      'amount': '₦96,000',
      'status': 'Settled',
    },
    {
      'id': 'PAY-2026-10',
      'date': 'Oct 30, 2026',
      'amount': '₦112,500',
      'status': 'Settled',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadEarnings();
    }
  }

  Future<void> _loadEarnings() async {
    try {
      final resp = await SuiteServices.instance.tutors.getTutorEarnings();
      if (!mounted) return;
      final rawPayouts = resp['payouts'];
      setState(() {
        _availableBalance =
            (resp['available_balance'] as num?)?.toInt() ?? 0;
        _completedHours =
            (resp['completed_hours'] as num?)?.toInt() ?? 0;
        _pendingBalance =
            (resp['pending_balance'] as num?)?.toInt() ?? 0;
        if (rawPayouts is List) {
          _payouts = rawPayouts.whereType<Map>().map((e) {
            final m = Map<String, dynamic>.from(e);
            final idStr = (m['id'] ?? 'PAYOUT').toString();
            final shortId = idStr.length > 8 ? idStr.substring(0, 8).toUpperCase() : idStr;
            final amt = (m['amount'] as num?)?.toInt() ?? 0;
            final created = (m['created_at'] ?? '').toString().split('T').first;
            return {
              'id': 'PAY-$shortId',
              'date': created.isNotEmpty ? created : 'Recent',
              'amount': '₦$amt',
              'status': (m['status'] ?? 'PENDING').toString(),
            };
          }).toList();
        }
      });
    } catch (_) {}
  }

  Future<void> _openPayoutSheet() async {
    final amountCtrl = TextEditingController(
      text: _availableBalance > 0 ? '$_availableBalance' : '5000',
    );
    final bankCtrl = TextEditingController();
    final accNumCtrl = TextEditingController();
    final accNameCtrl = TextEditingController(
      text: SessionContext.instance.fullName,
    );

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Request Bank Payout',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: amountCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Amount (NGN, min 1000)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: bankCtrl,
                decoration: const InputDecoration(labelText: 'Bank Name'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: accNumCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Account Number'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: accNameCtrl,
                decoration: const InputDecoration(labelText: 'Account Name'),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.skyBlue,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: _requesting
                      ? null
                      : () async {
                          final amount = double.tryParse(amountCtrl.text.trim()) ?? 0;
                          final bank = bankCtrl.text.trim();
                          final accNum = accNumCtrl.text.trim();
                          final accName = accNameCtrl.text.trim();
                          if (amount < 1000 || bank.isEmpty || accNum.isEmpty || accName.isEmpty) {
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              const SnackBar(content: Text('Enter amount (>= 1000) and full bank details.')),
                            );
                            return;
                          }
                          setState(() => _requesting = true);
                          setModalState(() {});
                          try {
                            await SuiteServices.instance.tutors.requestPayout(
                              amount: amount,
                              bankName: bank,
                              accountNumber: accNum,
                              accountName: accName,
                            );
                            if (ctx.mounted) Navigator.pop(ctx);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Payout request queued.')),
                            );
                            await _loadEarnings();
                          } on ApiException catch (e) {
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.message)));
                          } catch (e) {
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text('Payout failed: $e')));
                          } finally {
                            if (mounted) {
                              setState(() => _requesting = false);
                              setModalState(() {});
                            }
                          }
                        },
                  child: Text(_requesting ? 'Submitting...' : 'Submit Payout Request'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Earnings & Payouts',
        showBack: !widget.isTab,
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.skyBlue, AppColors.darkBlue],
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Available for Payout',
                    style: TextStyle(color: Colors.white70, fontSize: 13)),
                const SizedBox(height: 6),
                Text('₦$_availableBalance',
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 30,
                        fontWeight: FontWeight.w900)),
                const SizedBox(height: 12),
                Text(
                    '$_completedHours completed hours this month • Pending: ₦$_pendingBalance',
                    style: const TextStyle(color: Colors.white70, fontSize: 12)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: _requesting ? null : _openPayoutSheet,
            child: _requesting
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text('Request Bank Payout',
                    style: TextStyle(fontWeight: FontWeight.w800)),
          ),
          const SizedBox(height: 24),
          const Text(
            'Recent Payouts',
            style: TextStyle(
              fontWeight: FontWeight.w900,
              fontSize: 16,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 10),
          if (_payouts.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('No payout requests yet.', textAlign: TextAlign.center),
              ),
            )
          else
            ..._payouts.map(
              (p) => _payoutTile(p['id']!, p['date']!, p['amount']!, p['status']!),
            ),
        ],
      ),
    );
  }

  Widget _payoutTile(String id, String date, String amount, String status) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ListTile(
        title: Text(id, style: const TextStyle(fontWeight: FontWeight.w800)),
        subtitle: Text(date),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(amount,
                style: const TextStyle(
                    fontWeight: FontWeight.w900, color: AppColors.darkBlue)),
            Text(status,
                style: const TextStyle(color: Colors.green, fontSize: 11)),
          ],
        ),
      ),
    );
  }
}
