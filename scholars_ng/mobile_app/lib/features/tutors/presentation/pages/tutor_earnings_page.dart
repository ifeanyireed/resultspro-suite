import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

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
      setState(() {
        _availableBalance =
            (resp['available_balance'] as num?)?.toInt() ?? _availableBalance;
        _completedHours =
            (resp['completed_hours'] as num?)?.toInt() ?? _completedHours;
        _pendingBalance =
            (resp['pending_balance'] as num?)?.toInt() ?? _pendingBalance;
      });
    } catch (_) {}
  }

  Future<void> _requestPayout() async {
    setState(() => _requesting = true);
    try {
      await SuiteServices.instance.tutors.requestPayout(_availableBalance);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Payout request queued.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Payout failed: $e')));
    } finally {
      if (mounted) setState(() => _requesting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        automaticallyImplyLeading: !widget.isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Earnings & Payouts',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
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
            onPressed: _requesting ? null : _requestPayout,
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
          _payoutTile('PAY-2026-11', 'Nov 28, 2026', '₦96,000', 'Settled'),
          _payoutTile('PAY-2026-10', 'Oct 30, 2026', '₦112,500', 'Settled'),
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
