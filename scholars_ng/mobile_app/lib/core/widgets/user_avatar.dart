import 'package:flutter/material.dart';

const String kDefaultAvatarCdnBase =
    'https://res.cloudinary.com/qsdwzejd/image/upload/f_auto,q_auto/v1798328300/puzzlepro/assets/images';

final List<String> kDefaultCharacterAvatarUrls = List<String>.generate(
  20,
  (i) => '$kDefaultAvatarCdnBase/character${i + 1}.jpg',
);

final RegExp _characterAvatarPattern = RegExp(
  r'character(20|1[0-9]|[1-9])\.jpg(\?.*)?$',
  caseSensitive: false,
);

/// Matches a canonical character avatar URL or path (`character1.jpg`..`character20.jpg`)
/// to its bundled local asset path for instant offline-safe rendering.
String? matchLocalCharacterAvatarAsset(String? url) {
  final raw = (url ?? '').trim();
  if (raw.isEmpty) return null;
  final match = _characterAvatarPattern.firstMatch(raw);
  if (match == null) return null;
  final numStr = match.group(1);
  if (numStr == null) return null;
  return 'assets/avatars/character$numStr.jpg';
}

/// Deterministic character avatar asset matching the web app's
/// `/avatars/character1.jpg` .. `/avatars/character20.jpg` placeholders.
String resolveCharacterAvatarAsset(String seed) {
  final trimmed = seed.trim();
  final code = trimmed.isNotEmpty ? trimmed.codeUnitAt(0) : 1;
  final idx = (code % 20) + 1;
  return 'assets/avatars/character$idx.jpg';
}

/// Profile avatar that renders a user's uploaded [avatarUrl] when valid,
/// falling back to the deterministic web character avatar asset.
class UserAvatar extends StatelessWidget {
  final String? avatarUrl;
  final String seed;
  final double radius;

  const UserAvatar({
    super.key,
    this.avatarUrl,
    required this.seed,
    this.radius = 20,
  });

  @override
  Widget build(BuildContext context) {
    final fallbackAsset = resolveCharacterAvatarAsset(seed);
    final url = (avatarUrl ?? '').trim();
    final localCharacterAsset = matchLocalCharacterAvatarAsset(url);
    if (localCharacterAsset != null) {
      return CircleAvatar(
        radius: radius,
        backgroundImage: AssetImage(localCharacterAsset),
      );
    }

    final hasHttpUrl =
        url.startsWith('http://') || url.startsWith('https://');

    if (hasHttpUrl) {
      return CircleAvatar(
        radius: radius,
        backgroundImage: AssetImage(fallbackAsset),
        foregroundImage: NetworkImage(url),
        onForegroundImageError: (_, __) {},
      );
    }

    return CircleAvatar(
      radius: radius,
      backgroundImage: AssetImage(fallbackAsset),
    );
  }
}
