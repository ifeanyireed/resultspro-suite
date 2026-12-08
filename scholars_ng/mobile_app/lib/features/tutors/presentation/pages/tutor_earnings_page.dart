import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-407: Tutor Earnings & Payouts (`service_tutorspro`).
class TutorEarningsPage extends StatelessWidget {
  final bool isTab;
  const TutorEarningsPage({super.key, this.isTab = false});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        automaticallyImplyLeading: !isTab,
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
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Available for Payout',
                    style: TextStyle(color: Colors.white70, fontSize: 13)),
                SizedBox(height: 6),
                Text('₦148,500',
                    style: TextStyle(
                        color: Colors.white,
                        fontSize: 30,
                        fontWeight: FontWeight.w900)),
                SizedBox(height: 12),
                Text('27 completed hours this month • Pending: ₦22,000',
                    style: TextStyle(color: Colors.white70, fontSize: 12)),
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
            onPressed: () {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Payout request queued.')),
              );
            },
            child: const Text('Request Bank Payout',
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
