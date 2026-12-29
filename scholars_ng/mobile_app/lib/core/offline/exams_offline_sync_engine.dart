import 'dart:math';

import '../network/api_client.dart';
import '../services/suite_services.dart';
import 'sqlite_offline_store.dart';

/// Offline Pack download & answer-queue sync engine for **ExamsPRO**.
///
/// Downloads a subject's topics, questions, and MCQ options into
/// [SqliteOfflineStore] (`exams_offline_packs`, `exams_offline_topics`,
/// `exams_offline_questions`) and queues offline `POST /api/quiz/submit`
/// answers into `pending_sync_ops` with `operationType == 'EXAMSPRO_QUIZ_SUBMIT'`.
class ExamsOfflineSyncEngine {
  static const String opTypeQuizSubmit = 'EXAMSPRO_QUIZ_SUBMIT';

  static final ExamsOfflineSyncEngine instance = ExamsOfflineSyncEngine();

  SqliteOfflineStore? _store;
  final ExamsService _exams;
  final Random _random = Random();

  ExamsOfflineSyncEngine({
    SqliteOfflineStore? store,
    ExamsService? examsService,
  })  : _store = store,
        _exams = examsService ?? SuiteServices.instance.exams;

  Future<SqliteOfflineStore> _ensureStore() async {
    if (_store != null) return _store!;
    try {
      _store = await SqliteOfflineStore.open();
    } catch (_) {
      // Graceful in-memory fallback in widget tests where path_provider/sqflite
      // platform channels are not registered.
      _store = SqliteOfflineStore(appDocumentsDirectory: '');
    }
    return _store!;
  }

  /// Downloads topics, questions, and MCQ options for [subjectId] into SQLite.
  Future<Map<String, dynamic>> downloadSubjectPack({
    required String examId,
    required String examName,
    required String subjectId,
    required String subjectName,
  }) async {
    final store = await _ensureStore();

    final topicsResp = await _exams
        .getSubjectTopics(subjectId)
        .catchError((_) => <String, dynamic>{});
    final rawTopics = topicsResp['topics'] ?? topicsResp['data'];
    final topics = rawTopics is List
        ? rawTopics
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList()
        : <Map<String, dynamic>>[];

    final qResp = await _exams
        .getSubjectQuestions(subjectId, limit: 0)
        .catchError((_) => <String, dynamic>{});
    final rawQuestions = qResp['questions'] ?? qResp['data'];
    var questions = rawQuestions is List
        ? rawQuestions
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList()
        : <Map<String, dynamic>>[];

    // Fallback: if subject-wide query returned empty while topics exist,
    // collect per-topic questions (up to 15 topics).
    if (questions.isEmpty && topics.isNotEmpty) {
      final byId = <String, Map<String, dynamic>>{};
      for (final topic in topics.take(15)) {
        final tid = (topic['id'] ?? '').toString();
        if (tid.isEmpty) continue;
        try {
          final tResp = await _exams.getTopicQuestions(tid, limit: 0);
          final tRaw = tResp['questions'] ?? tResp['data'];
          if (tRaw is List) {
            for (final item in tRaw.whereType<Map>()) {
              final q = Map<String, dynamic>.from(item);
              final qid = (q['id'] ?? '').toString();
              if (qid.isNotEmpty) byId[qid] = q;
            }
          }
        } catch (_) {}
      }
      questions = byId.values.toList();
    }

    await store.saveExamsOfflinePack(
      examId: examId,
      examName: examName,
      subjectId: subjectId,
      subjectName: subjectName,
      topics: topics,
      questions: questions,
    );

    final pack = await store.getExamsOfflinePack(subjectId);
    return pack ??
        {
          'subject_id': subjectId,
          'exam_id': examId,
          'exam_name': examName,
          'subject_name': subjectName,
          'topics_count': topics.length,
          'questions_count': questions.length,
          'downloaded_at': DateTime.now().toUtc().toIso8601String(),
        };
  }

  Future<Map<String, dynamic>?> getSubjectPack(String subjectId) async {
    final store = await _ensureStore();
    return store.getExamsOfflinePack(subjectId);
  }

  Future<List<Map<String, dynamic>>> listDownloadedPacks() async {
    final store = await _ensureStore();
    return store.getExamsOfflinePacks();
  }

  Future<void> removeSubjectPack(String subjectId) async {
    final store = await _ensureStore();
    await store.removeExamsOfflinePack(subjectId);
  }

  Future<List<Map<String, dynamic>>> loadOfflineTopics(String subjectId) async {
    final store = await _ensureStore();
    return store.getExamsOfflineTopics(subjectId);
  }

  Future<List<Map<String, dynamic>>> loadOfflineYears(String subjectId) async {
    final store = await _ensureStore();
    return store.getExamsOfflineYears(subjectId);
  }

  Future<List<Map<String, dynamic>>> loadOfflineQuestions({
    String? subjectId,
    String? topicId,
    int? year,
    String? type,
    int limit = 20,
  }) async {
    final store = await _ensureStore();
    final all = await store.getExamsOfflineQuestions(
      subjectId: subjectId,
      topicId: topicId,
      year: year,
      type: type,
    );
    if (all.isEmpty) return const [];
    final shuffled = List<Map<String, dynamic>>.from(all)..shuffle(_random);
    if (limit > 0 && shuffled.length > limit) {
      return shuffled.sublist(0, limit);
    }
    return shuffled;
  }

  /// Queues a `POST /api/quiz/submit` payload into SQLite `pending_sync_ops`.
  Future<PendingSyncOpModel> enqueueQuizAnswer({
    required String questionId,
    String? selectedOptionId,
    String? textAnswer,
    required int timeTakenMs,
    required String sessionId,
  }) async {
    final store = await _ensureStore();
    final ts = DateTime.now().millisecondsSinceEpoch;
    final op = PendingSyncOpModel(
      operationId: 'op-exams-submit-$questionId-$ts',
      operationType: opTypeQuizSubmit,
      entityId: questionId,
      clientTimestamp: ts,
      payload: {
        'questionId': questionId,
        if (selectedOptionId != null && selectedOptionId.isNotEmpty)
          'selectedOptionId': selectedOptionId,
        if (textAnswer != null && textAnswer.isNotEmpty)
          'textAnswer': textAnswer,
        'timeTakenMs': timeTakenMs,
        'sessionId': sessionId,
      },
    );
    await store.enqueueSyncOperation(op);
    return op;
  }

  Future<int> pendingAnswerCount() async {
    final store = await _ensureStore();
    final ops = await store.getPendingSyncOperationsByType(opTypeQuizSubmit);
    return ops.length;
  }

  /// Replays queued `POST /api/quiz/submit` operations in chronological order.
  Future<Map<String, int>> synchronizePendingAnswers() async {
    final store = await _ensureStore();
    final pending =
        await store.getPendingSyncOperationsByType(opTypeQuizSubmit);
    int synced = 0;
    int failed = 0;

    for (final op in pending) {
      final p = op.payload;
      final qid = (p['questionId'] ?? op.entityId).toString();
      if (qid.isEmpty) {
        await store.markOperationSynchronized(op.operationId);
        continue;
      }
      try {
        await _exams.submitQuizAnswer(
          questionId: qid,
          selectedOptionId: p['selectedOptionId']?.toString(),
          textAnswer: p['textAnswer']?.toString(),
          timeTakenMs: (p['timeTakenMs'] as num?)?.toInt() ?? 1000,
          sessionId: (p['sessionId'] ?? 'offline-local').toString(),
        );
        await store.markOperationSynchronized(op.operationId);
        synced++;
      } on ApiException catch (e) {
        // Non-retryable 400/404 should not block the queue indefinitely.
        if (e.statusCode == 400 || e.statusCode == 404) {
          await store.markOperationSynchronized(op.operationId);
        } else {
          failed++;
        }
      } catch (_) {
        failed++;
      }
    }

    final remaining = await pendingAnswerCount();
    return {
      'synced': synced,
      'failed': failed,
      'remaining': remaining,
    };
  }
}
