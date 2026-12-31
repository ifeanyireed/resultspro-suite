import 'dart:convert';
import 'package:http/http.dart' as http;
import '../services/suite_services.dart';
import '../session/session_context.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  ApiException(this.statusCode, this.message);

  @override
  String toString() => 'ApiException($statusCode): $message';
}

/// Standardized HTTP client that attaches `Authorization`, `X-Tenant-ID`,
/// and `X-Tenant-Slug` from [SessionContext].
class ApiClient {
  final String baseUrl;
  final String _refreshBaseUrl;
  final http.Client _http;
  final SessionContext _session;

  ApiClient({
    required this.baseUrl,
    String? refreshBaseUrl,
    http.Client? httpClient,
    SessionContext? session,
  })  : _refreshBaseUrl = refreshBaseUrl ?? SuiteEndpoints.users,
        _http = httpClient ?? http.Client(),
        _session = session ?? SessionContext.instance;

  Map<String, String> get _headers {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (_session.accessToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer ${_session.accessToken}';
    }
    if (_session.tenantId.isNotEmpty) {
      headers['X-Tenant-ID'] = _session.tenantId;
    }
    if (_session.tenantSlug.isNotEmpty) {
      headers['X-Tenant-Slug'] = _session.tenantSlug;
    }
    return headers;
  }

  Uri _uri(String path, [Map<String, String>? query]) {
    final normalizedBase =
        baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    final normalizedPath = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$normalizedBase$normalizedPath')
        .replace(queryParameters: query);
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? query,
  }) async {
    return _sendWithRefresh(
      () => _http.get(_uri(path, query), headers: _headers),
      path: path,
    );
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
  }) async {
    return _sendWithRefresh(
      () => _http.post(
        _uri(path, query),
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
      path: path,
    );
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    return _sendWithRefresh(
      () => _http.patch(
        _uri(path),
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
      path: path,
    );
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    return _sendWithRefresh(
      () => _http.put(
        _uri(path),
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
      path: path,
    );
  }

  Future<Map<String, dynamic>> delete(
    String path, {
    Map<String, String>? query,
  }) async {
    return _sendWithRefresh(
      () => _http.delete(_uri(path, query), headers: _headers),
      path: path,
    );
  }

  Future<Map<String, dynamic>> postMultipart(
    String path, {
    required String fileField,
    required String filePath,
    Map<String, String>? fields,
  }) async {
    return _sendWithRefresh(() async {
      final req = http.MultipartRequest('POST', _uri(path));
      final authHeaders = _headers;
      authHeaders.remove('Content-Type');
      req.headers.addAll(authHeaders);
      if (fields != null && fields.isNotEmpty) {
        req.fields.addAll(fields);
      }
      req.files.add(await http.MultipartFile.fromPath(fileField, filePath));
      final streamed = await _http.send(req);
      return http.Response.fromStream(streamed);
    }, path: path);
  }

  Future<Map<String, dynamic>> _sendWithRefresh(
    Future<http.Response> Function() requestFn, {
    required String path,
  }) async {
    var response = await requestFn();
    if (response.statusCode == 401 &&
        !path.contains('/auth/') &&
        _session.refreshToken.isNotEmpty) {
      final refreshed = await _tryRefreshToken();
      if (refreshed) {
        response = await requestFn();
      }
    }
    return _decode(response);
  }

  Future<bool> _tryRefreshToken() async {
    try {
      final normalizedRefreshBase = _refreshBaseUrl.endsWith('/')
          ? _refreshBaseUrl.substring(0, _refreshBaseUrl.length - 1)
          : _refreshBaseUrl;
      final refreshUri = Uri.parse('$normalizedRefreshBase/api/v1/auth/refresh');
      final res = await _http.post(
        refreshUri,
        headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        body: jsonEncode({
          'refresh_token': _session.refreshToken,
          if (_session.tenantId.isNotEmpty) 'tenant_id': _session.tenantId,
        }),
      );
      if (res.statusCode >= 200 && res.statusCode < 300) {
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) {
          _session.hydrateFromAuthResponse(decoded);
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  Map<String, dynamic> _decode(http.Response response) {
    final raw = response.body.isEmpty ? '{}' : response.body;
    dynamic decoded;
    try {
      decoded = jsonDecode(raw);
    } catch (_) {
      throw ApiException(
        response.statusCode,
        'Unexpected server response (${response.statusCode})',
      );
    }
    final map =
        decoded is Map<String, dynamic> ? decoded : <String, dynamic>{'data': decoded};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return map;
    }
    final msg = (map['error'] ?? map['message'] ?? 'Request failed').toString();
    throw ApiException(response.statusCode, msg);
  }
}
