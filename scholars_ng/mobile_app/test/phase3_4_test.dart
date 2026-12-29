import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';

void main() {
  group('Phase 3-4 OCR, Notices & SOS Contracts', () {
    test('ResultsService.extractMarksheetOcr posts to /api/v1/results/ocr/extract with query params', () async {
      late http.Request captured;
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        captured = req;
        return http.Response(jsonEncode({'extracted_rows': []}), 200);
      });

      final results = ResultsService(
        ApiClient(baseUrl: 'https://results.test', httpClient: mockHttp, session: session),
      );

      await results.extractMarksheetOcr(
        campusId: 'camp-1',
        className: 'JSS 2 Gold',
        payload: {'filename': 'sheet.jpg'},
      );

      expect(captured.method, 'POST');
      expect(captured.url.path, '/api/v1/results/ocr/extract');
      expect(captured.url.queryParameters['campus_id'], 'camp-1');
      expect(captured.url.queryParameters['class_name'], 'JSS 2 Gold');
    });

    test('CampusService.getNotices and sendSosAlert hit verified endpoints', () async {
      final calls = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        calls.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'data': []}), 200);
      });

      final campus = CampusService(
        ApiClient(baseUrl: 'https://campus.test', httpClient: mockHttp, session: session),
      );

      await campus.getNotices();
      await campus.sendSosAlert({'type': 'SOS', 'message': 'Help'});

      expect(calls, [
        'GET /api/v1/campus/notices',
        'POST /api/v1/campus/security',
      ]);
    });
  });
}
