import 'dart:convert';
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';
import 'campus_feed_models.dart';

/// Tenant- and user-isolated SQLite cache for the latest 30 Campus Social Feed posts.
class CampusFeedCache {
  CampusFeedCache._();
  static final CampusFeedCache instance = CampusFeedCache._();

  Database? _db;

  Future<Database> _database() async {
    if (_db != null && _db!.isOpen) return _db!;
    final dir = await getApplicationDocumentsDirectory();
    final dbPath = '${dir.path}/campus_feed_cache_v1.db';
    _db = await openDatabase(
      dbPath,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE IF NOT EXISTS cached_feed_posts (
            tenant_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            post_id TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            sort_order INTEGER NOT NULL,
            cached_at TEXT NOT NULL,
            PRIMARY KEY (tenant_id, user_id, post_id)
          )
        ''');
      },
    );
    return _db!;
  }

  Future<void> saveFeedPosts({
    required String tenantId,
    required String userId,
    required List<FeedPost> posts,
  }) async {
    if (tenantId.trim().isEmpty || userId.trim().isEmpty) return;
    try {
      final db = await _database();
      final now = DateTime.now().toUtc().toIso8601String();
      final top = posts.take(30).toList();
      await db.transaction((txn) async {
        await txn.delete(
          'cached_feed_posts',
          where: 'tenant_id = ? AND user_id = ?',
          whereArgs: [tenantId, userId],
        );
        for (var i = 0; i < top.length; i++) {
          await txn.insert(
            'cached_feed_posts',
            {
              'tenant_id': tenantId,
              'user_id': userId,
              'post_id': top[i].id,
              'payload_json': jsonEncode(top[i].toJson()),
              'sort_order': i,
              'cached_at': now,
            },
            conflictAlgorithm: ConflictAlgorithm.replace,
          );
        }
      });
    } catch (_) {}
  }

  Future<List<FeedPost>> loadFeedPosts({
    required String tenantId,
    required String userId,
  }) async {
    if (tenantId.trim().isEmpty || userId.trim().isEmpty) return const [];
    try {
      final db = await _database();
      final rows = await db.query(
        'cached_feed_posts',
        columns: ['payload_json'],
        where: 'tenant_id = ? AND user_id = ?',
        whereArgs: [tenantId, userId],
        orderBy: 'sort_order ASC',
        limit: 30,
      );
      return rows
          .map((r) {
            final raw = (r['payload_json'] ?? '').toString();
            final map = jsonDecode(raw) as Map<String, dynamic>;
            return FeedPost.fromJson(map);
          })
          .where((p) => p.id.isNotEmpty)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> clearAll() async {
    try {
      final db = await _database();
      await db.delete('cached_feed_posts');
    } catch (_) {}
  }
}
