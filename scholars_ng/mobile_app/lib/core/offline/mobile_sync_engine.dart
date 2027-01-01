// ClassroomPRO Mobile Synchronization Engine (Architecture §10 & §11)
//
// Shares the exact backend synchronization contract with the Web PWA:
// - `GET /api/content/manifests`
// - `GET /api/content/packages/:packageId`
// - `POST /api/sync/push` (idempotent batch upload using `operation_id`)
// - `GET /api/sync/status`

import 'package:http/http.dart' as http;
import '../network/api_client.dart';
import '../services/suite_services.dart';
import '../session/session_context.dart';
import 'sqlite_offline_store.dart';

class MobileSyncEngine {
  final SqliteOfflineStore store;
  final ClassroomService _classroom;
  final SessionContext _session;
  final http.Client _http;
  final String? _fallbackStudentId;

  MobileSyncEngine({
    required this.store,
    ClassroomService? classroomService,
    SessionContext? session,
    http.Client? httpClient,
    String? apiBaseUrl,
    String? studentId,
  })  : _session = session ?? SessionContext.instance,
        _http = httpClient ?? http.Client(),
        _fallbackStudentId = studentId,
        _classroom = classroomService ??
            (apiBaseUrl != null
                ? ClassroomService(
                    ApiClient(
                      baseUrl: apiBaseUrl.replaceFirst(RegExp(r'/api/?$'), ''),
                      httpClient: httpClient,
                      session: session,
                    ),
                  )
                : SuiteServices.instance.classroom);

  String get _resolvedStudentId {
    if (_session.userId.isNotEmpty) return _session.userId;
    if (_fallbackStudentId != null && _fallbackStudentId.isNotEmpty) {
      return _fallbackStudentId;
    }
    return 'student-demo-1';
  }

  /// Selectively downloads a curriculum package by packageId (e.g. `pkg-nerdc-pri4-math-t1`)
  /// and caches Markdown lessons in SQLite + image diagrams on the device file system.
  Future<void> downloadCurriculumPackage(String packageId) async {
    final decoded = await _classroom.getPackage(packageId);
    final rawPkg = decoded['package'] is Map<String, dynamic>
        ? decoded['package'] as Map<String, dynamic>
        : decoded;
    final lessons = rawPkg['lessons'] as List<dynamic>? ?? [];
    final pkgId = (rawPkg['package_id'] ?? packageId).toString();
    final topRegistry = decoded['asset_registry'] is Map
        ? Map<String, dynamic>.from(decoded['asset_registry'] as Map)
        : (rawPkg['asset_registry'] is Map
            ? Map<String, dynamic>.from(rawPkg['asset_registry'] as Map)
            : <String, dynamic>{});

    for (final rawLesson in lessons) {
      final l = rawLesson as Map<String, dynamic>;
      final contentId = (l['content_id'] ?? '').toString();
      final resolvedMd = (l['resolved_markdown'] as String?) ?? '';
      final rawMd = (l['markdown_content'] as String?) ?? '';
      final lessonModel = LocalLessonModel(
        contentId: contentId,
        packageId: pkgId,
        classCode: (rawPkg['class_code'] ?? '').toString(),
        subjectId: (rawPkg['subject_id'] ?? '').toString(),
        term: (rawPkg['term'] ?? 't1').toString(),
        week: (l['week'] as num?)?.toInt() ?? 1,
        topic: (l['topic'] ?? '').toString(),
        subtopic: (l['subtopic'] as String?) ?? '',
        version: (l['version'] as num?)?.toInt() ?? 1,
        checksumSha256: (l['checksum_sha256'] as String?) ?? '',
        markdownContent: resolvedMd.isNotEmpty ? resolvedMd : rawMd,
        youtubeId: (l['youtube_id'] as String?) ?? '',
        youtubeUrl: (l['youtube_url'] as String?) ?? '',
      );
      await store.saveLesson(lessonModel);

      // Best-effort download of diagram/image assets to device filesystem.
      final lessonResolvedAssets = l['resolved_assets'] is Map
          ? Map<String, dynamic>.from(l['resolved_assets'] as Map)
          : <String, dynamic>{};
      final assets = l['assets'];
      if (assets is List) {
        for (final rawAsset in assets) {
          var assetId = '';
          var url = '';
          if (rawAsset is String) {
            assetId = rawAsset;
            url = (lessonResolvedAssets[assetId] ?? '').toString();
            if (url.isEmpty && topRegistry[assetId] is Map) {
              final meta = topRegistry[assetId] as Map;
              url = (meta['delivery_url'] ?? meta['url'] ?? '').toString();
            }
          } else if (rawAsset is Map) {
            assetId = (rawAsset['asset_id'] ?? '').toString();
            url =
                (rawAsset['cloudinary_url'] ?? rawAsset['url'] ?? '').toString();
          }
          if (assetId.isEmpty || url.isEmpty) continue;
          try {
            final imgRes = await _http.get(Uri.parse(url));
            if (imgRes.statusCode >= 200 && imgRes.statusCode < 300) {
              await store.cacheAssetToFileSystem(
                assetId: assetId,
                contentId: contentId,
                cloudinaryUrl: url,
                imageBytes: imgRes.bodyBytes,
              );
            }
          } catch (_) {
            // Keep lesson text even if an image asset fails to download
          }
        }
      }
    }

    await store.savePackageManifest({
      ...rawPkg,
      'package_id': pkgId,
    });
    await store.savePackBundle(pkgId, {
      ...rawPkg,
      'package_id': pkgId,
      if (topRegistry.isNotEmpty) 'asset_registry': topRegistry,
    });
  }

  /// Queues an offline quiz attempt in SQLite with a deterministic idempotent operation_id
  Future<PendingSyncOpModel> recordOfflineQuizAttempt({
    required String quizId,
    required double score,
    required double maxScore,
    required Map<String, int> answers,
  }) async {
    final ts = DateTime.now().millisecondsSinceEpoch;
    final op = PendingSyncOpModel(
      operationId: 'op-mobile-quiz-$quizId-$ts',
      operationType: 'QUIZ_ATTEMPT',
      entityId: quizId,
      clientTimestamp: ts,
      payload: {
        'score': score,
        'max_score': maxScore,
        'answers': answers,
        'student_id': _resolvedStudentId,
      },
    );
    await store.enqueueSyncOperation(op);
    return op;
  }

  /// Pushes all pending SQLite operations to `POST /api/sync/push` idempotently
  Future<int> synchronizePendingOperations() async {
    final pending = (await store.getPendingSyncOperations())
        .where((op) => op.operationType != 'EXAMSPRO_QUIZ_SUBMIT')
        .toList();
    if (pending.isEmpty) return 0;

    final decoded = await _classroom.pushSyncOperations({
      'student_id': _resolvedStudentId,
      'device_id': 'flutter-mobile-sqlite',
      'operations': pending.map((op) => op.toApiJson()).toList(),
    });

    final results = decoded['results'] as List<dynamic>? ?? [];
    for (final r in results) {
      if (r is! Map) continue;
      final opId = r['operation_id']?.toString();
      if (opId != null && opId.isNotEmpty) {
        await store.markOperationSynchronized(opId);
      }
    }
    return results.length;
  }

  /// Checks `GET /api/sync/status` and prunes any revoked study packs from SQLite.
  Future<Map<String, dynamic>> syncStatusAndPruneRevoked() async {
    final status = await _classroom.getSyncStatus(studentId: _resolvedStudentId);
    final revoked = status['revoked_pack_ids'];
    if (revoked is List) {
      for (final id in revoked) {
        final pkgId = id.toString();
        if (pkgId.isNotEmpty) {
          await store.removeOfflinePackage(pkgId);
        }
      }
    }
    return status;
  }
}
