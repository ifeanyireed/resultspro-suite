/// Shared defensive parsing and formatting helpers for the mobile dashboards.
List<Map<String, dynamic>> extractMapList(
  dynamic raw, [
  List<String> keys = const ['data', 'items', 'records'],
]) {
  if (raw is List) {
    return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }
  if (raw is Map) {
    for (final key in keys) {
      final candidate = raw[key];
      if (candidate is List) {
        return candidate
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    }
  }
  return const <Map<String, dynamic>>[];
}

Map<String, dynamic> asMap(dynamic raw) {
  if (raw is Map<String, dynamic>) return raw;
  if (raw is Map) return Map<String, dynamic>.from(raw);
  return <String, dynamic>{};
}

double asDouble(dynamic value, [double fallback = 0.0]) {
  if (value is num) return value.toDouble();
  if (value is String) {
    final cleaned = value.replaceAll(RegExp(r'[^0-9.-]'), '');
    return double.tryParse(cleaned) ?? fallback;
  }
  return fallback;
}

int asInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) {
    final cleaned = value.replaceAll(RegExp(r'[^0-9-]'), '');
    return int.tryParse(cleaned) ?? fallback;
  }
  return fallback;
}

String formatCompactNumber(num value, {String prefix = ''}) {
  if (value >= 1000000) {
    final formatted = (value / 1000000).toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), '');
    return '$prefix${formatted}M';
  }
  if (value >= 1000) {
    final formatted = (value / 1000).toStringAsFixed(1).replaceAll(RegExp(r'\.0$'), '');
    return '$prefix${formatted}k';
  }
  return '$prefix${value.toStringAsFixed(value is int || value == value.roundToDouble() ? 0 : 1)}';
}

String formatNaira(num amount) {
  final rounded = amount.round();
  final str = rounded.abs().toString();
  final buffer = StringBuffer();
  for (var i = 0; i < str.length; i++) {
    final posFromRight = str.length - i;
    buffer.write(str[i]);
    if (posFromRight > 1 && posFromRight % 3 == 1) {
      buffer.write(',');
    }
  }
  final sign = rounded < 0 ? '-' : '';
  return '$sign₦${buffer.toString()}';
}
