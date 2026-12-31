import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';
import 'chat_page.dart';

class NewChatPage extends StatefulWidget {
  const NewChatPage({super.key});

  @override
  State<NewChatPage> createState() => _NewChatPageState();
}

class _NewChatPageState extends State<NewChatPage> {
  final TextEditingController _searchController = TextEditingController();
  String _query = '';
  bool _loading = false;
  List<Map<String, String>> _contacts = <Map<String, String>>[];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadContacts();
    }
  }

  Future<void> _loadContacts() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getStaff();
      final raw = extractMapList(resp, ['staff', 'data']);
      final myId = SessionContext.instance.userId.trim();
      final myEmail = SessionContext.instance.email.trim().toLowerCase();

      final mapped = raw
          .map((m) {
            final userId = (m['user_id'] ?? '').toString().trim();
            final rowId = (m['id'] ?? '').toString().trim();
            final email = (m['email'] ?? '').toString().trim().toLowerCase();
            final effectiveId = userId.isNotEmpty ? userId : rowId;
            return {
              'id': effectiveId,
              'email': email,
              'name': (m['full_name'] ?? m['name'] ?? 'Staff').toString(),
              'role': (m['designation'] ?? m['role'] ?? 'School Staff').toString(),
              'avatar': 'assets/images/photo09.jpeg',
            };
          })
          .where((c) {
            if (c['id']!.isEmpty && c['email']!.isEmpty) return false;
            if (myId.isNotEmpty && c['id'] == myId) return false;
            if (myEmail.isNotEmpty && c['email'] == myEmail) return false;
            return true;
          })
          .toList();

      if (!mounted) return;
      setState(() {
        _contacts = mapped;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final filtered = _contacts.where((c) {
      if (q.isEmpty) return true;
      return c['name']!.toLowerCase().contains(q) ||
          c['role']!.toLowerCase().contains(q) ||
          c['email']!.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: const ModernSubpageAppBar(
        title: 'New Message',
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_loading) const LinearProgressIndicator(),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Container(
              height: 48,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                boxShadow: [
                  BoxShadow(
                      color: Colors.black.withValues(alpha: 0.03),
                      blurRadius: 15,
                      offset: const Offset(0, 5)),
                ],
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Search teachers or admins...',
                  hintStyle: TextStyle(
                      color: AppColors.darkBlue.withValues(alpha: 0.3),
                      fontSize: 14),
                  prefixIcon: Icon(Icons.search,
                      color: AppColors.darkBlue.withValues(alpha: 0.3),
                      size: 20),
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Text('School Directory',
                style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue)),
          ),
          Expanded(
            child: !_loading && filtered.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        _contacts.isEmpty
                            ? 'No staff contacts available for this school yet.'
                            : 'No staff members match "$_query".',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.darkBlue.withValues(alpha: 0.55),
                        ),
                      ),
                    ),
                  )
                : ListView.builder(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    itemCount: filtered.length,
                    itemBuilder: (context, index) {
                      final c = filtered[index];
                      return _buildContactRow(
                        context,
                        c['id']!,
                        c['email']!,
                        c['name']!,
                        c['role']!,
                        c['avatar']!,
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactRow(
    BuildContext context,
    String id,
    String email,
    String name,
    String role,
    String avatarPath,
  ) {
    return InkWell(
      onTap: () {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (context) => ChatPage(
              contactName: name,
              contactRole: role,
              avatarPath: avatarPath,
              recipientId: id,
              recipientEmail: email,
            ),
          ),
        );
      },
      borderRadius: BorderRadius.circular(20),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 10,
                offset: const Offset(0, 5))
          ],
        ),
        child: Row(
          children: [
            CircleAvatar(radius: 24, backgroundImage: AssetImage(avatarPath)),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name,
                      style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 4),
                  Text(role,
                      style: TextStyle(
                          fontSize: 12,
                          color: AppColors.darkBlue.withValues(alpha: 0.5))),
                ],
              ),
            ),
            const Icon(Icons.chat_bubble_outline,
                color: AppColors.skyBlue, size: 20),
          ],
        ),
      ),
    );
  }
}
