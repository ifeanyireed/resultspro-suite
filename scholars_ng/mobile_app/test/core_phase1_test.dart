import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/entitlements/entitlement_service.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/offline/mobile_sync_engine.dart';
import 'package:school_hub_flutter/core/offline/sqlite_offline_store.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';

void main() {
  group('SessionContext & EntitlementService', () {
    test('parseEnabledModules handles List and JSON string', () {
      expect(
        SessionContext.parseEnabledModules('["campuspro", "resultspro"]'),
        {'CAMPUSPRO', 'RESULTSPRO'},
      );
      expect(
        SessionContext.parseEnabledModules(['tutorspro', 'examspro']),
        {'TUTORSPRO', 'EXAMSPRO'},
      );
      expect(SessionContext.parseEnabledModules(''), isNull);
      expect(SessionContext.parseEnabledModules(null), isNull);
    });

    test('hydrateFromAuthResponse extracts email, deduplicates tenants, and switches tenant', () async {
      final session = SessionContext.forTest();
      session.hydrateFromAuthResponse({
        'access_token': 'tok-1',
        'refresh_token': 'ref-1',
        'tenant_id': 't-1',
        'tenant_slug': 'greenwood',
        'tenants': {
          'greenwood': {'id': 't-1', 'role': 'teacher'},
          'portal.greenwood.edu.ng': {'id': 't-1', 'role': 'teacher'},
          'oakridge': {'id': 't-2', 'role': 'parent'},
        },
        'user': {
          'id': 'u-99',
          'full_name': 'Adaobi Nwosu',
          'email': 'adaobi@greenwood.ng',
          'role': 'teacher',
        },
      });

      expect(session.userId, 'u-99');
      expect(session.fullName, 'Adaobi Nwosu');
      expect(session.email, 'adaobi@greenwood.ng');
      expect(session.role, SuiteRole.teacher);
      expect(session.memberships.length, 2);
      expect(
        session.memberships.firstWhere((m) => m.tenantId == 't-1').tenantSlug,
        'greenwood',
      );

      final second = session.memberships.firstWhere((m) => m.tenantId == 't-2');
      await session.switchTenant(second);
      expect(session.tenantId, 't-2');
      expect(session.tenantSlug, 'oakridge');
      expect(session.role, SuiteRole.parent);
    });

    test('EntitlementService refreshes enabled_modules from tenant JSON', () async {
      final session = SessionContext.forTest()
        ..updateSession(
          userId: 'u-1',
          tenantId: 't-1',
          accessToken: 'jwt-1',
        );

      final mockHttp = MockClient((req) async {
        expect(req.url.path, '/api/v1/tenants/t-1');
        return http.Response(
          jsonEncode({'id': 't-1', 'enabled_modules': '["campuspro","resultspro"]'}),
          200,
        );
      });

      final users = UsersService(
        ApiClient(baseUrl: 'https://users.test', httpClient: mockHttp, session: session),
      );
      final svc = EntitlementService.withDeps(users: users, session: session);
      final modules = await svc.refreshTenantModules();

      expect(modules, {'CAMPUSPRO', 'RESULTSPRO'});
      expect(session.hasModule('CAMPUSPRO'), isTrue);
      expect(session.hasModule('TUTORSPRO'), isFalse);
    });
  });

  group('ApiClient', () {
    test('attaches auth/tenant headers and refreshes token on 401', () async {
      final session = SessionContext.forTest()
        ..updateSession(
          accessToken: 'expired-jwt',
          refreshToken: 'valid-refresh',
          tenantId: 'tenant-123',
          tenantSlug: 'loral',
        );

      var dataCalls = 0;
      var refreshCalls = 0;

      final mockHttp = MockClient((req) async {
        if (req.url.path == '/api/v1/auth/refresh') {
          refreshCalls++;
          return http.Response(
            jsonEncode({'access_token': 'fresh-jwt', 'refresh_token': 'refresh-2'}),
            200,
          );
        }
        dataCalls++;
        if (dataCalls == 1) {
          expect(req.headers['Authorization'], 'Bearer expired-jwt');
          expect(req.headers['X-Tenant-ID'], 'tenant-123');
          expect(req.headers['X-Tenant-Slug'], 'loral');
          return http.Response(jsonEncode({'error': 'expired'}), 401);
        }
        expect(req.headers['Authorization'], 'Bearer fresh-jwt');
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final client = ApiClient(
        baseUrl: 'https://campus.test',
        refreshBaseUrl: 'https://users.test',
        httpClient: mockHttp,
        session: session,
      );

      final result = await client.get('/api/v1/campus/classes');
      expect(result['ok'], isTrue);
      expect(refreshCalls, 1);
      expect(dataCalls, 2);
      expect(session.accessToken, 'fresh-jwt');
    });
  });

  group('MobileSyncEngine', () {
    test('downloads package, pushes offline quiz attempt, and prunes revoked packs', () async {
      final tempDir = await Directory.systemTemp.createTemp('scholars_sync_test_');
      addTearDown(() async {
        if (await tempDir.exists()) {
          await tempDir.delete(recursive: true);
        }
      });

      final session = SessionContext.forTest()
        ..updateSession(
          userId: 'stu-77',
          tenantId: 'ten-1',
          accessToken: 'jwt-stu',
        );

      final mockHttp = MockClient((req) async {
        expect(req.headers['Authorization'], 'Bearer jwt-stu');
        if (req.url.path == '/api/content/packages/pkg-math-t1') {
          return http.Response(
            jsonEncode({
              'package': {
                'package_id': 'pkg-math-t1',
                'class_code': 'SS2',
                'subject_id': 'math',
                'term': 't1',
                'lessons': [
                  {
                    'content_id': 'les-1',
                    'week': 1,
                    'topic': 'Quadratics',
                    'version': 1,
                    'markdown_content': '# Quadratics',
                  }
                ],
              }
            }),
            200,
          );
        }
        if (req.url.path == '/api/sync/push') {
          final body = jsonDecode(req.body) as Map<String, dynamic>;
          expect(body['student_id'], 'stu-77');
          final ops = body['operations'] as List<dynamic>;
          return http.Response(
            jsonEncode({
              'results': ops
                  .map((o) => {'operation_id': (o as Map)['operation_id'], 'status': 'synced'})
                  .toList(),
            }),
            200,
          );
        }
        if (req.url.path == '/api/sync/status') {
          return http.Response(
            jsonEncode({'revoked_pack_ids': ['pkg-math-t1']}),
            200,
          );
        }
        return http.Response('{}', 404);
      });

      final store = SqliteOfflineStore(appDocumentsDirectory: tempDir.path);
      final classroom = ClassroomService(
        ApiClient(baseUrl: 'https://classroom.test', httpClient: mockHttp, session: session),
      );
      final engine = MobileSyncEngine(
        store: store,
        classroomService: classroom,
        session: session,
        httpClient: mockHttp,
      );

      await engine.downloadCurriculumPackage('pkg-math-t1');
      final lesson = await store.getLesson('les-1');
      expect(lesson, isNotNull);
      expect(lesson!.topic, 'Quadratics');

      await engine.recordOfflineQuizAttempt(
        quizId: 'quiz-1',
        score: 8,
        maxScore: 10,
        answers: {'q1': 0},
      );
      expect((await store.getPendingSyncOperations()).length, 1);

      final syncedCount = await engine.synchronizePendingOperations();
      expect(syncedCount, 1);
      expect(await store.getPendingSyncOperations(), isEmpty);

      await engine.syncStatusAndPruneRevoked();
      expect(await store.getLesson('les-1'), isNull);
    });
  });
}
