import 'package:flutter/material.dart';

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
