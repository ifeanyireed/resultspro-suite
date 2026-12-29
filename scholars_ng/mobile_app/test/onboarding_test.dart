import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';

void main() {
  group('In-App Onboarding UsersService Contracts', () {
    test('verifyEmail, createTenant, assignTenantRole, and linkFamilyWard hit verified endpoints', () async {
      final requests = <Map<String, dynamic>>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        requests.add({
          'method': req.method,
          'path': req.url.path,
          'body': req.body.isEmpty ? {} : jsonDecode(req.body),
        });
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final users = UsersService(
        ApiClient(baseUrl: 'https://users.test', httpClient: mockHttp, session: session),
      );

      await users.verifyEmail('654321');
      await users.createTenant({'name': 'Sunrise Academy', 'slug': 'sunrise'});
      await users.assignTenantRole('t-1', userId: 'u-1', role: 'parent');
      await users.linkFamilyWard(
        parentUserId: 'u-1',
        childUserId: 'stu-9',
        relationshipType: 'mother',
        isEmergencyContact: true,
      );

      expect(requests[0]['method'], 'POST');
      expect(requests[0]['path'], '/api/v1/auth/verify-email');
      expect(requests[0]['body'], {'otp': '654321'});

      expect(requests[1]['method'], 'POST');
      expect(requests[1]['path'], '/api/v1/tenants');

      expect(requests[2]['method'], 'POST');
      expect(requests[2]['path'], '/api/v1/tenants/t-1/roles');
      expect(requests[2]['body'], {'user_id': 'u-1', 'role': 'parent'});

      expect(requests[3]['method'], 'POST');
      expect(requests[3]['path'], '/api/v1/family/relationships');
      expect(requests[3]['body'], {
        'parent_user_id': 'u-1',
        'child_user_id': 'stu-9',
        'relationship_type': 'mother',
        'is_emergency_contact': true,
      });
    });
  });
}
