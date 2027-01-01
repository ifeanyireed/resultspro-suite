// ClassroomPRO Mobile Offline Storage Layer — SQLite & Local File System (Architecture §10)
//
// Architectural Rules:
// 1. Structured data (downloaded curriculum hierarchies, Markdown lesson bodies, version metadata,
//    cached asset file mappings, quizzes, student reading progress, and pending sync operations)
//    is persisted in SQLite tables.
// 2. Optimized diagram/image assets downloaded from Cloudinary are saved in local device storage
//    (`{appDocsDir}/classroompro_assets/{asset_id}.webp`) and referenced by local file path in SQLite.
//    Image binary blobs are NEVER stored inside SQLite columns.
// 3. Interrupted downloads are tracked via `download_state` and `checksum_sha256` so partial packages
//    recover cleanly without corrupting existing offline lessons.

import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

enum MobileSyncState {
  downloaded('Downloaded'),
  pendingSync('Pending synchronization'),
  synchronizing('Synchronizing'),
  synchronized('Synchronized'),
  failed('Failed'),
  updateAvailable('Update available');

  final String label;
  const MobileSyncState(this.label);
}

/// SQLite DDL Schema statements for the ClassroomPRO mobile application
class ClassroomProSqliteSchema {
  static const int schemaVersion = 3;

  static const List<String> createTableStatements = [
    '''
    CREATE TABLE IF NOT EXISTS downloaded_packages (
      package_id TEXT PRIMARY KEY,
      curriculum TEXT NOT NULL DEFAULT 'NERDC',
      education_level TEXT NOT NULL,
      class_code TEXT NOT NULL,
      class_label TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      term TEXT NOT NULL,
      term_label TEXT NOT NULL,
      package_version INTEGER NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      checksum_sha256 TEXT NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'Downloaded',
      downloaded_at TEXT NOT NULL
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS downloaded_lessons (
      content_id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL,
      class_code TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      term TEXT NOT NULL,
      week INTEGER NOT NULL,
      topic TEXT NOT NULL,
      subtopic TEXT,
      version INTEGER NOT NULL,
      checksum_sha256 TEXT NOT NULL,
      markdown_content TEXT NOT NULL,
      youtube_id TEXT,
      youtube_url TEXT,
      estimated_minutes INTEGER DEFAULT 35,
      downloaded_at TEXT NOT NULL,
      FOREIGN KEY (package_id) REFERENCES downloaded_packages(package_id) ON DELETE CASCADE
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS local_assets (
      asset_id TEXT PRIMARY KEY,
      content_id TEXT NOT NULL,
      cloudinary_url TEXT NOT NULL,
      local_file_path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      cached_at TEXT NOT NULL
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS offline_quizzes (
      quiz_id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      title TEXT NOT NULL,
      duration_min INTEGER NOT NULL DEFAULT 10,
      questions_json TEXT NOT NULL
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS student_progress (
      content_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      completion_pct INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      last_scroll_pos INTEGER NOT NULL DEFAULT 0,
      client_timestamp INTEGER NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'Pending synchronization'
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS pending_sync_ops (
      operation_id TEXT PRIMARY KEY,
      operation_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      client_timestamp INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'Pending synchronization',
      retry_count INTEGER NOT NULL DEFAULT 0
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS exams_offline_packs (
      subject_id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      exam_name TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      topics_count INTEGER NOT NULL DEFAULT 0,
      questions_count INTEGER NOT NULL DEFAULT 0,
      downloaded_at TEXT NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'Downloaded'
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS exams_offline_topics (
      topic_id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      name TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 0,
      questions_count INTEGER NOT NULL DEFAULT 0,
      difficulty TEXT,
      mastery INTEGER NOT NULL DEFAULT 0,
      syllabus_content TEXT,
      ai_lesson_notes TEXT
    );
    ''',
    '''
    CREATE TABLE IF NOT EXISTS exams_offline_questions (
      question_id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      year INTEGER,
      question_type TEXT NOT NULL DEFAULT 'mcq',
      body_text TEXT NOT NULL,
      body_image_url TEXT,
      difficulty TEXT,
      coin_reward INTEGER NOT NULL DEFAULT 1,
      explanation_standard TEXT,
      options_json TEXT NOT NULL DEFAULT '[]'
    );
    ''',
  ];
}

class LocalLessonModel {
  final String contentId;
  final String packageId;
  final String classCode;
  final String subjectId;
  final String term;
  final int week;
  final String topic;
  final String subtopic;
  final int version;
  final String checksumSha256;
  final String markdownContent;
  final String youtubeId;
  final String youtubeUrl;

  const LocalLessonModel({
    required this.contentId,
    required this.packageId,
    required this.classCode,
    required this.subjectId,
    required this.term,
    required this.week,
    required this.topic,
    required this.subtopic,
    required this.version,
    required this.checksumSha256,
    required this.markdownContent,
    required this.youtubeId,
    required this.youtubeUrl,
  });

  factory LocalLessonModel.fromSqlMap(Map<String, dynamic> map) {
    return LocalLessonModel(
      contentId: (map['content_id'] ?? '').toString(),
      packageId: (map['package_id'] ?? '').toString(),
      classCode: (map['class_code'] ?? '').toString(),
      subjectId: (map['subject_id'] ?? '').toString(),
      term: (map['term'] ?? '').toString(),
      week: (map['week'] as num?)?.toInt() ?? 1,
      topic: (map['topic'] ?? '').toString(),
      subtopic: (map['subtopic'] ?? '').toString(),
      version: (map['version'] as num?)?.toInt() ?? 1,
      checksumSha256: (map['checksum_sha256'] ?? '').toString(),
      markdownContent: (map['markdown_content'] ?? '').toString(),
      youtubeId: (map['youtube_id'] ?? '').toString(),
      youtubeUrl: (map['youtube_url'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toSqlMap(String downloadedAt) => {
        'content_id': contentId,
        'package_id': packageId,
        'class_code': classCode,
        'subject_id': subjectId,
        'term': term,
        'week': week,
        'topic': topic,
        'subtopic': subtopic,
        'version': version,
        'checksum_sha256': checksumSha256,
        'markdown_content': markdownContent,
        'youtube_id': youtubeId,
        'youtube_url': youtubeUrl,
        'downloaded_at': downloadedAt,
      };
}

class PendingSyncOpModel {
  final String operationId;
  final String operationType; // QUIZ_ATTEMPT, LESSON_PROGRESS, BOOKMARK
  final String entityId;
  final int clientTimestamp;
  final Map<String, dynamic> payload;
  final MobileSyncState syncState;
  final int retryCount;

  const PendingSyncOpModel({
    required this.operationId,
    required this.operationType,
    required this.entityId,
    required this.clientTimestamp,
    required this.payload,
    this.syncState = MobileSyncState.pendingSync,
    this.retryCount = 0,
  });

  factory PendingSyncOpModel.fromSqlMap(Map<String, dynamic> map) {
    Map<String, dynamic> decodedPayload = {};
    final rawPayload = map['payload_json'];
    if (rawPayload is String && rawPayload.isNotEmpty) {
      try {
        final d = jsonDecode(rawPayload);
        if (d is Map<String, dynamic>) decodedPayload = d;
      } catch (_) {}
    }
    final stateLabel = (map['sync_state'] ?? '').toString();
    final matchedState = MobileSyncState.values.firstWhere(
      (s) => s.label == stateLabel,
      orElse: () => MobileSyncState.pendingSync,
    );
    return PendingSyncOpModel(
      operationId: (map['operation_id'] ?? '').toString(),
      operationType: (map['operation_type'] ?? '').toString(),
      entityId: (map['entity_id'] ?? '').toString(),
      clientTimestamp: (map['client_timestamp'] as num?)?.toInt() ?? 0,
      payload: decodedPayload,
      syncState: matchedState,
      retryCount: (map['retry_count'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toApiJson() => {
        'operation_id': operationId,
        'operation_type': operationType,
        'entity_id': entityId,
        'client_timestamp': clientTimestamp,
        'payload': payload,
      };
}

/// Manages SQLite record persistence and local file storage for downloaded Cloudinary images
class SqliteOfflineStore {
  final String appDocumentsDirectory;
  Database? _db;
  final Map<String, Map<String, dynamic>> _packagesTable = {};
  final Map<String, Map<String, dynamic>> _packBundlesTable = {};
  final Map<String, LocalLessonModel> _lessonsTable = {};
  final Map<String, String> _assetFilePaths = {};
  final Map<String, PendingSyncOpModel> _syncQueueTable = {};
  final Map<String, Map<String, dynamic>> _examPacksTable = {};
  final Map<String, Map<String, dynamic>> _examTopicsTable = {};
  final Map<String, Map<String, dynamic>> _examQuestionsTable = {};

  SqliteOfflineStore({
    required this.appDocumentsDirectory,
    Database? database,
  }) : _db = database;

  /// Opens the SQLite database using `path_provider` and `sqflite` and applies
  /// [ClassroomProSqliteSchema.createTableStatements].
  static Future<SqliteOfflineStore> open() async {
    final dir = await getApplicationDocumentsDirectory();
    final store = SqliteOfflineStore(appDocumentsDirectory: dir.path);
    await store.initDatabase();
    return store;
  }

  Future<void> initDatabase() async {
    final dbPath = '$appDocumentsDirectory/classroompro_offline.db';
    _db = await openDatabase(
      dbPath,
      version: ClassroomProSqliteSchema.schemaVersion,
      onCreate: (db, version) async {
        for (final stmt in ClassroomProSqliteSchema.createTableStatements) {
          await db.execute(stmt);
        }
        await db.execute(
          'CREATE TABLE IF NOT EXISTS pack_bundles (package_id TEXT PRIMARY KEY, bundle_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
        );
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        for (final stmt in ClassroomProSqliteSchema.createTableStatements) {
          await db.execute(stmt);
        }
        await db.execute(
          'CREATE TABLE IF NOT EXISTS pack_bundles (package_id TEXT PRIMARY KEY, bundle_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
        );
      },
    );
  }

  Database? get database => _db;

  /// Stores an image file on the device filesystem and records only its path in SQLite
  Future<String> cacheAssetToFileSystem({
    required String assetId,
    required String contentId,
    required String cloudinaryUrl,
    required List<int> imageBytes,
  }) async {
    final safeName = assetId
        .replaceAll('asset://', '')
        .replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    final assetDir = Directory('$appDocumentsDirectory/classroompro_assets');
    if (!await assetDir.exists()) {
      await assetDir.create(recursive: true);
    }
    final filePath = '${assetDir.path}/$safeName.webp';
    final file = File(filePath);
    await file.writeAsBytes(imageBytes, flush: true);

    _assetFilePaths[assetId] = filePath;
    if (_db != null) {
      await _db!.insert(
        'local_assets',
        {
          'asset_id': assetId,
          'content_id': contentId,
          'cloudinary_url': cloudinaryUrl,
          'local_file_path': filePath,
          'size_bytes': imageBytes.length,
          'cached_at': DateTime.now().toUtc().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    return filePath;
  }

  Future<String?> resolveLocalAssetPath(String assetId) async {
    final cached = _assetFilePaths[assetId];
    if (cached != null) return cached;
    if (_db != null) {
      final rows = await _db!.query(
        'local_assets',
        columns: ['local_file_path'],
        where: 'asset_id = ?',
        whereArgs: [assetId],
        limit: 1,
      );
      if (rows.isNotEmpty) {
        final path = rows.first['local_file_path']?.toString();
        if (path != null) _assetFilePaths[assetId] = path;
        return path;
      }
    }
    return null;
  }

  String? getLocalAssetPath(String assetId) => _assetFilePaths[assetId];

  Future<void> savePackageManifest(Map<String, dynamic> pkg) async {
    final packageId = (pkg['package_id'] ?? pkg['id'] ?? '').toString();
    final now = DateTime.now().toUtc().toIso8601String();
    final row = {
      'package_id': packageId,
      'curriculum': (pkg['curriculum'] ?? 'NERDC').toString(),
      'education_level': (pkg['education_level'] ?? 'SSS').toString(),
      'class_code': (pkg['class_code'] ?? '').toString(),
      'class_label': (pkg['class_label'] ?? pkg['class_code'] ?? '').toString(),
      'subject_id': (pkg['subject_id'] ?? '').toString(),
      'subject_name': (pkg['subject_name'] ?? pkg['title'] ?? '').toString(),
      'term': (pkg['term'] ?? 't1').toString(),
      'term_label': (pkg['term_label'] ?? pkg['term'] ?? 'Term 1').toString(),
      'package_version': (pkg['package_version'] as num?)?.toInt() ?? 1,
      'size_bytes': (pkg['size_bytes'] as num?)?.toInt() ?? 0,
      'checksum_sha256': (pkg['checksum_sha256'] ?? '').toString(),
      'sync_state': MobileSyncState.downloaded.label,
      'downloaded_at': now,
    };

    if (_db != null) {
      await _db!.insert(
        'downloaded_packages',
        row,
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } else {
      _packagesTable[packageId] = {
        ...pkg,
        ...row,
      };
    }
  }

  Future<void> savePackBundle(
    String packageId,
    Map<String, dynamic> bundle,
  ) async {
    final now = DateTime.now().toUtc().toIso8601String();
    final copy = Map<String, dynamic>.from(bundle);
    if (_db != null) {
      await _db!.execute(
        'CREATE TABLE IF NOT EXISTS pack_bundles (package_id TEXT PRIMARY KEY, bundle_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
      );
      await _db!.insert(
        'pack_bundles',
        {
          'package_id': packageId,
          'bundle_json': jsonEncode(copy),
          'updated_at': now,
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } else {
      _packBundlesTable[packageId] = copy;
    }
  }

  Future<Map<String, dynamic>?> getPackBundle(String packageId) async {
    if (_db != null) {
      try {
        final rows = await _db!.query(
          'pack_bundles',
          where: 'package_id = ?',
          whereArgs: [packageId],
          limit: 1,
        );
        if (rows.isEmpty) return null;
        final raw = rows.first['bundle_json']?.toString() ?? '';
        if (raw.isEmpty) return null;
        final decoded = jsonDecode(raw);
        return decoded is Map ? Map<String, dynamic>.from(decoded) : null;
      } catch (_) {
        return null;
      }
    }
    final mem = _packBundlesTable[packageId];
    return mem != null ? Map<String, dynamic>.from(mem) : null;
  }

  Future<List<Map<String, dynamic>>> getDownloadedPackages() async {
    if (_db != null) {
      return _db!.query(
        'downloaded_packages',
        orderBy: 'downloaded_at DESC',
      );
    }
    return _packagesTable.values.toList();
  }

  Future<void> saveLesson(LocalLessonModel lesson) async {
    final now = DateTime.now().toUtc().toIso8601String();
    if (_db != null) {
      await _db!.insert(
        'downloaded_lessons',
        lesson.toSqlMap(now),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } else {
      _lessonsTable[lesson.contentId] = lesson;
    }
  }

  Future<LocalLessonModel?> getLesson(String contentId) async {
    if (_db != null) {
      final rows = await _db!.query(
        'downloaded_lessons',
        where: 'content_id = ?',
        whereArgs: [contentId],
        limit: 1,
      );
      if (rows.isEmpty) return null;
      return LocalLessonModel.fromSqlMap(rows.first);
    }
    return _lessonsTable[contentId];
  }

  Future<List<LocalLessonModel>> getLessonsForPackage(String packageId) async {
    if (_db != null) {
      final rows = await _db!.query(
        'downloaded_lessons',
        where: 'package_id = ?',
        whereArgs: [packageId],
        orderBy: 'week ASC',
      );
      return rows.map(LocalLessonModel.fromSqlMap).toList();
    }
    final list = _lessonsTable.values
        .where((l) => l.packageId == packageId)
        .toList()
      ..sort((a, b) => a.week.compareTo(b.week));
    return list;
  }

  Future<void> saveStudentProgress({
    required String contentId,
    required String studentId,
    required int completionPct,
    required bool completed,
    int lastScrollPos = 0,
  }) async {
    if (_db == null) return;
    await _db!.insert(
      'student_progress',
      {
        'content_id': contentId,
        'student_id': studentId,
        'completion_pct': completionPct,
        'completed': completed ? 1 : 0,
        'last_scroll_pos': lastScrollPos,
        'client_timestamp': DateTime.now().millisecondsSinceEpoch,
        'sync_state': MobileSyncState.pendingSync.label,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> enqueueSyncOperation(PendingSyncOpModel op) async {
    if (_db != null) {
      await _db!.insert(
        'pending_sync_ops',
        {
          'operation_id': op.operationId,
          'operation_type': op.operationType,
          'entity_id': op.entityId,
          'client_timestamp': op.clientTimestamp,
          'payload_json': jsonEncode(op.payload),
          'sync_state': op.syncState.label,
          'retry_count': op.retryCount,
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } else {
      _syncQueueTable[op.operationId] = op;
    }
  }

  Future<List<PendingSyncOpModel>> getPendingSyncOperations() async {
    if (_db != null) {
      final rows = await _db!.query(
        'pending_sync_ops',
        where: 'sync_state != ?',
        whereArgs: [MobileSyncState.synchronized.label],
        orderBy: 'client_timestamp ASC',
      );
      return rows.map(PendingSyncOpModel.fromSqlMap).toList();
    }
    return _syncQueueTable.values.toList();
  }

  Future<void> markOperationSynchronized(String operationId) async {
    if (_db != null) {
      await _db!.delete(
        'pending_sync_ops',
        where: 'operation_id = ?',
        whereArgs: [operationId],
      );
    } else {
      _syncQueueTable.remove(operationId);
    }
  }

  Future<void> removeOfflinePackage(String packageId) async {
    if (_db != null) {
      final lessonRows = await _db!.query(
        'downloaded_lessons',
        columns: ['content_id'],
        where: 'package_id = ?',
        whereArgs: [packageId],
      );
      for (final r in lessonRows) {
        final cid = r['content_id']?.toString();
        if (cid == null || cid.isEmpty) continue;
        final assets = await _db!.query(
          'local_assets',
          columns: ['asset_id', 'local_file_path'],
          where: 'content_id = ?',
          whereArgs: [cid],
        );
        for (final a in assets) {
          final aid = a['asset_id']?.toString();
          final fp = a['local_file_path']?.toString();
          if (aid != null) _assetFilePaths.remove(aid);
          if (fp != null && fp.isNotEmpty) {
            try {
              final f = File(fp);
              if (await f.exists()) await f.delete();
            } catch (_) {}
          }
        }
        await _db!.delete('local_assets', where: 'content_id = ?', whereArgs: [cid]);
      }
      await _db!.delete('downloaded_lessons', where: 'package_id = ?', whereArgs: [packageId]);
      await _db!.delete('offline_quizzes', where: 'package_id = ?', whereArgs: [packageId]);
      await _db!.delete('downloaded_packages', where: 'package_id = ?', whereArgs: [packageId]);
      try {
        await _db!.delete('pack_bundles', where: 'package_id = ?', whereArgs: [packageId]);
      } catch (_) {}
    } else {
      _packagesTable.remove(packageId);
      _packBundlesTable.remove(packageId);
      _lessonsTable.removeWhere((_, lesson) => lesson.packageId == packageId);
    }
  }

  // ── ExamsPRO Offline Pack CRUD ──────────────────────────────────────────────

  Future<void> saveExamsOfflinePack({
    required String examId,
    required String examName,
    required String subjectId,
    required String subjectName,
    required List<Map<String, dynamic>> topics,
    required List<Map<String, dynamic>> questions,
  }) async {
    final now = DateTime.now().toUtc().toIso8601String();
    final packRow = <String, dynamic>{
      'subject_id': subjectId,
      'exam_id': examId,
      'exam_name': examName,
      'subject_name': subjectName,
      'topics_count': topics.length,
      'questions_count': questions.length,
      'downloaded_at': now,
      'sync_state': MobileSyncState.downloaded.label,
    };

    if (_db != null) {
      await _db!.transaction((txn) async {
        await txn.delete(
          'exams_offline_topics',
          where: 'subject_id = ?',
          whereArgs: [subjectId],
        );
        await txn.delete(
          'exams_offline_questions',
          where: 'subject_id = ?',
          whereArgs: [subjectId],
        );
        await txn.insert(
          'exams_offline_packs',
          packRow,
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
        for (final t in topics) {
          final tid = (t['id'] ?? '').toString();
          if (tid.isEmpty) continue;
          await txn.insert(
            'exams_offline_topics',
            {
              'topic_id': tid,
              'subject_id': subjectId,
              'name': (t['name'] ?? 'Topic').toString(),
              'order_index': (t['orderIndex'] as num?)?.toInt() ?? 0,
              'questions_count': (t['questions'] as num?)?.toInt() ?? 0,
              'difficulty': (t['difficulty'] ?? 'medium').toString(),
              'mastery': (t['mastery'] as num?)?.toInt() ?? 0,
              'syllabus_content': t['syllabusContent']?.toString(),
              'ai_lesson_notes': t['aiLessonNotes']?.toString(),
            },
            conflictAlgorithm: ConflictAlgorithm.replace,
          );
        }
        for (final q in questions) {
          final qid = (q['id'] ?? '').toString();
          if (qid.isEmpty) continue;
          final rawOpts = q['options'] is List ? q['options'] : const [];
          await txn.insert(
            'exams_offline_questions',
            {
              'question_id': qid,
              'subject_id': subjectId,
              'topic_id': (q['topicId'] ?? '').toString(),
              'year': (q['year'] as num?)?.toInt(),
              'question_type': (q['type'] ?? 'mcq').toString().toLowerCase(),
              'body_text': (q['bodyText'] ?? q['questionText'] ?? '').toString(),
              'body_image_url': q['bodyImageUrl']?.toString(),
              'difficulty': q['difficulty']?.toString(),
              'coin_reward': (q['coinReward'] as num?)?.toInt() ?? 1,
              'explanation_standard': q['explanationStandard']?.toString(),
              'options_json': jsonEncode(rawOpts),
            },
            conflictAlgorithm: ConflictAlgorithm.replace,
          );
        }
      });
    } else {
      _examPacksTable[subjectId] = packRow;
      _examTopicsTable.removeWhere((_, v) => v['subject_id'] == subjectId);
      _examQuestionsTable.removeWhere((_, v) => v['subject_id'] == subjectId);
      for (final t in topics) {
        final tid = (t['id'] ?? '').toString();
        if (tid.isEmpty) continue;
        _examTopicsTable[tid] = {
          'topic_id': tid,
          'subject_id': subjectId,
          'name': (t['name'] ?? 'Topic').toString(),
          'order_index': (t['orderIndex'] as num?)?.toInt() ?? 0,
          'questions_count': (t['questions'] as num?)?.toInt() ?? 0,
          'difficulty': (t['difficulty'] ?? 'medium').toString(),
          'mastery': (t['mastery'] as num?)?.toInt() ?? 0,
          'syllabus_content': t['syllabusContent']?.toString(),
          'ai_lesson_notes': t['aiLessonNotes']?.toString(),
        };
      }
      for (final q in questions) {
        final qid = (q['id'] ?? '').toString();
        if (qid.isEmpty) continue;
        final rawOpts = q['options'] is List ? q['options'] : const [];
        _examQuestionsTable[qid] = {
          'question_id': qid,
          'subject_id': subjectId,
          'topic_id': (q['topicId'] ?? '').toString(),
          'year': (q['year'] as num?)?.toInt(),
          'question_type': (q['type'] ?? 'mcq').toString().toLowerCase(),
          'body_text': (q['bodyText'] ?? q['questionText'] ?? '').toString(),
          'body_image_url': q['bodyImageUrl']?.toString(),
          'difficulty': q['difficulty']?.toString(),
          'coin_reward': (q['coinReward'] as num?)?.toInt() ?? 1,
          'explanation_standard': q['explanationStandard']?.toString(),
          'options_json': jsonEncode(rawOpts),
        };
      }
    }
  }

  Future<List<Map<String, dynamic>>> getExamsOfflinePacks() async {
    if (_db != null) {
      return _db!.query('exams_offline_packs', orderBy: 'downloaded_at DESC');
    }
    return _examPacksTable.values
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<Map<String, dynamic>?> getExamsOfflinePack(String subjectId) async {
    if (_db != null) {
      final rows = await _db!.query(
        'exams_offline_packs',
        where: 'subject_id = ?',
        whereArgs: [subjectId],
        limit: 1,
      );
      return rows.isEmpty ? null : rows.first;
    }
    final found = _examPacksTable[subjectId];
    return found == null ? null : Map<String, dynamic>.from(found);
  }

  Future<List<Map<String, dynamic>>> getExamsOfflineTopics(
    String subjectId,
  ) async {
    final List<Map<String, dynamic>> rows;
    if (_db != null) {
      rows = await _db!.query(
        'exams_offline_topics',
        where: 'subject_id = ?',
        whereArgs: [subjectId],
        orderBy: 'order_index ASC',
      );
    } else {
      rows = _examTopicsTable.values
          .where((e) => e['subject_id'] == subjectId)
          .toList()
        ..sort((a, b) => ((a['order_index'] as num?)?.toInt() ?? 0)
            .compareTo((b['order_index'] as num?)?.toInt() ?? 0));
    }

    return rows
        .map((r) => <String, dynamic>{
              'id': r['topic_id'],
              'subjectId': r['subject_id'],
              'name': r['name'],
              'orderIndex': r['order_index'],
              'questions': r['questions_count'],
              'difficulty': r['difficulty'],
              'mastery': r['mastery'],
              'syllabusContent': r['syllabus_content'],
              'aiLessonNotes': r['ai_lesson_notes'],
            })
        .toList();
  }

  Future<List<Map<String, dynamic>>> getExamsOfflineYears(
    String subjectId,
  ) async {
    final questions = await getExamsOfflineQuestions(subjectId: subjectId);
    final countsByYear = <int, int>{};
    for (final q in questions) {
      final yr = (q['year'] as num?)?.toInt();
      if (yr != null && yr > 0) {
        countsByYear[yr] = (countsByYear[yr] ?? 0) + 1;
      }
    }
    final years = countsByYear.keys.toList()..sort((a, b) => b.compareTo(a));
    return years
        .map((yr) => <String, dynamic>{
              'year': yr,
              'questions': countsByYear[yr] ?? 0,
              'mastery': 0,
            })
        .toList();
  }

  Future<List<Map<String, dynamic>>> getExamsOfflineQuestions({
    String? subjectId,
    String? topicId,
    int? year,
    String? type,
    int limit = 0,
  }) async {
    final cleanType = (type ?? '').trim().toLowerCase();
    final List<Map<String, dynamic>> rawRows;

    if (_db != null) {
      final whereParts = <String>[];
      final whereArgs = <Object?>[];
      if (subjectId != null && subjectId.isNotEmpty) {
        whereParts.add('subject_id = ?');
        whereArgs.add(subjectId);
      }
      if (topicId != null && topicId.isNotEmpty) {
        whereParts.add('topic_id = ?');
        whereArgs.add(topicId);
      }
      if (year != null) {
        whereParts.add('year = ?');
        whereArgs.add(year);
      }
      if (cleanType.isNotEmpty && cleanType != 'all') {
        if (cleanType == 'mcq') {
          whereParts.add("LOWER(question_type) IN ('mcq', 'mcqs')");
        } else {
          whereParts.add('LOWER(question_type) = ?');
          whereArgs.add(cleanType);
        }
      }
      rawRows = await _db!.query(
        'exams_offline_questions',
        where: whereParts.isEmpty ? null : whereParts.join(' AND '),
        whereArgs: whereArgs.isEmpty ? null : whereArgs,
        limit: limit > 0 ? limit : null,
      );
    } else {
      Iterable<Map<String, dynamic>> filtered = _examQuestionsTable.values;
      if (subjectId != null && subjectId.isNotEmpty) {
        filtered = filtered.where((r) => r['subject_id'] == subjectId);
      }
      if (topicId != null && topicId.isNotEmpty) {
        filtered = filtered.where((r) => r['topic_id'] == topicId);
      }
      if (year != null) {
        filtered = filtered.where((r) => (r['year'] as num?)?.toInt() == year);
      }
      if (cleanType.isNotEmpty && cleanType != 'all') {
        if (cleanType == 'mcq') {
          filtered = filtered.where((r) {
            final t = (r['question_type'] ?? '').toString().toLowerCase();
            return t == 'mcq' || t == 'mcqs';
          });
        } else {
          filtered = filtered.where(
            (r) => (r['question_type'] ?? '').toString().toLowerCase() == cleanType,
          );
        }
      }
      rawRows = limit > 0 ? filtered.take(limit).toList() : filtered.toList();
    }

    return rawRows.map((r) {
      List<dynamic> decodedOpts = const [];
      final rawOpts = r['options_json'];
      if (rawOpts is String && rawOpts.isNotEmpty) {
        try {
          final parsed = jsonDecode(rawOpts);
          if (parsed is List) decodedOpts = parsed;
        } catch (_) {}
      }
      return <String, dynamic>{
        'id': r['question_id'],
        'topicId': int.tryParse((r['topic_id'] ?? '').toString()) ?? r['topic_id'],
        'type': r['question_type'],
        'bodyText': r['body_text'],
        'bodyImageUrl': r['body_image_url'],
        'difficulty': r['difficulty'],
        'year': r['year'],
        'coinReward': r['coin_reward'],
        'explanationStandard': r['explanation_standard'],
        'options': decodedOpts,
      };
    }).toList();
  }

  Future<void> removeExamsOfflinePack(String subjectId) async {
    if (_db != null) {
      await _db!.transaction((txn) async {
        await txn.delete(
          'exams_offline_questions',
          where: 'subject_id = ?',
          whereArgs: [subjectId],
        );
        await txn.delete(
          'exams_offline_topics',
          where: 'subject_id = ?',
          whereArgs: [subjectId],
        );
        await txn.delete(
          'exams_offline_packs',
          where: 'subject_id = ?',
          whereArgs: [subjectId],
        );
      });
    } else {
      _examPacksTable.remove(subjectId);
      _examTopicsTable.removeWhere((_, v) => v['subject_id'] == subjectId);
      _examQuestionsTable.removeWhere((_, v) => v['subject_id'] == subjectId);
    }
  }

  Future<List<PendingSyncOpModel>> getPendingSyncOperationsByType(
    String operationType,
  ) async {
    final all = await getPendingSyncOperations();
    return all.where((op) => op.operationType == operationType).toList();
  }
}
