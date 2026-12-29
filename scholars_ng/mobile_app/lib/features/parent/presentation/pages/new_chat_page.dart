import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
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

  List<Map<String, String>> _contacts = [
    {
      'id': 'staff-1',
      'name': 'Mrs. Grace',
      'role': 'Mathematics Teacher',
      'avatar': 'assets/images/photo09.jpeg',
    },
    {
      'id': 'staff-2',
      'name': 'Mr. Johnson',
      'role': 'History Teacher',
      'avatar': 'assets/images/photo01.jpeg',
    },
    {
      'id': 'staff-3',
      'name': 'Coach Davis',
      'role': 'Physical Education',
      'avatar': 'assets/images/photo11.jpeg',
    },
    {
      'id': 'staff-4',
      'name': 'Admin Office',
      'role': 'School Administration',
      'avatar': 'assets/images/logo.png',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadContacts();
    }
  }

  Future<void> _loadContacts() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getStaff();
      final raw = resp['staff'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _contacts = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'id': (m['id'] ?? m['user_id'] ?? '').toString(),
              'name': (m['full_name'] ?? m['name'] ?? 'Staff').toString(),
              'role': (m['role'] ?? m['designation'] ?? 'Faculty').toString(),
              'avatar': 'assets/images/photo09.jpeg',
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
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
          c['role']!.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.darkBlue, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text('New Message',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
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
                      color: Colors.black.withOpacity(0.03),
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
                      color: AppColors.darkBlue.withOpacity(0.3), fontSize: 14),
                  prefixIcon: Icon(Icons.search,
                      color: AppColors.darkBlue.withOpacity(0.3), size: 20),
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Text('Suggested Contacts',
                style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue)),
          ),
          Expanded(
            child: ListView.builder(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24),
              itemCount: filtered.length,
              itemBuilder: (context, index) {
                final c = filtered[index];
                return _buildContactRow(
                  context,
                  c['id']!,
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

  Widget _buildContactRow(BuildContext context, String id, String name,
      String role, String avatarPath) {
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
                color: Colors.black.withOpacity(0.02),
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
                          color: AppColors.darkBlue.withOpacity(0.5))),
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
