import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';

import '../i18n.dart';

/// App 端访客统计上报：启动和切换底部导航时向网站 Worker 记录一次访问。
/// 失败时静默忽略，不影响 App 任何功能。
class VisitReporter {
  VisitReporter._();

  static const String _endpoint = 'https://zhuzhouchurch.com/api/visit';
  static const MethodChannel _deviceChannel = MethodChannel('mustardseed/device');

  static const List<String> tabKeys = [
    'home',
    'sermons',
    'qt',
    'testimonies',
    'discussion',
    'guestbook',
    'prayer',
  ];

  static const Map<String, Map<String, String>> _titles = {
    'home': {'zh': '主页', 'en': 'Home'},
    'sermons': {'zh': '讲道', 'en': 'Sermons'},
    'qt': {'zh': 'QT', 'en': 'QT'},
    'testimonies': {'zh': '见证', 'en': 'Testimonies'},
    'discussion': {'zh': '讨论', 'en': 'Discussion'},
    'guestbook': {'zh': '留言', 'en': 'Guestbook'},
    'prayer': {'zh': '祷告墙', 'en': 'Prayer Wall'},
  };

  static String? _cachedVersion;
  static String? _cachedPlatform;
  static String? _cachedModel;

  /// 上报某个底部导航页面（启动时为 home，切换时传入对应 tab key）
  static void reportTab(String key) {
    final t = _titles[key];
    if (t == null) return;
    final title = t[AppLocale.value] ?? t['zh'] ?? '';
    unawaited(_send('/app/$key', title));
  }

  static void reportIndex(int index) {
    if (index >= 0 && index < tabKeys.length) {
      reportTab(tabKeys[index]);
    }
  }

  static Future<void> _send(String page, String title) async {
    try {
      final platform = _cachedPlatform ??= _platformName();
      if (platform.isEmpty) return;
      final version = _cachedVersion ??= await _readVersion();
      final model = _cachedModel ??= await _readModel(platform);
      final osName = _osDisplayName(platform);
      final osVersion = _parseOsVersion(Platform.operatingSystemVersion);
      final body = jsonEncode({
        'page': page,
        'title': title,
        'ref': '',
        'lang': AppLocale.value,
        'appPlatform': platform,
        'appVersion': version,
        'model': model,
        'osName': osName,
        'osVersion': osVersion,
        'browserName': '芥菜种 App',
      });
      await http
          .post(
            Uri.parse(_endpoint),
            headers: {'Content-Type': 'application/json'},
            body: body,
          )
          .timeout(const Duration(seconds: 8));
    } catch (_) {
      // 统计上报失败不影响正常使用
    }
  }

  static String _platformName() {
    if (Platform.isAndroid) return 'android';
    if (Platform.isMacOS) return 'macos';
    if (Platform.isWindows) return 'windows';
    if (Platform.isIOS) return 'ios';
    if (Platform.isLinux) return 'linux';
    return '';
  }

  static String _osDisplayName(String platform) {
    return switch (platform) {
      'android' => 'Android',
      'macos' => 'macOS',
      'windows' => 'Windows',
      'ios' => 'iOS',
      'linux' => 'Linux',
      _ => platform,
    };
  }

  static String _parseOsVersion(String raw) {
    final s = raw.trim();
    if (s.isEmpty) return '';
    final v = RegExp(r'Version\s+([0-9]+(?:\.[0-9]+)*)', caseSensitive: false)
        .firstMatch(s);
    if (v != null) return v.group(1)!;
    final n = RegExp(r'([0-9]+(?:\.[0-9]+)*)').firstMatch(s);
    return n?.group(1) ?? '';
  }

  static Future<String> _readVersion() async {
    try {
      final info = await PackageInfo.fromPlatform();
      var v = info.version.trim();
      final b = info.buildNumber.trim();
      if (v.isEmpty) return '';
      if (v.startsWith('v')) return v;
      if (RegExp(r'^\d{4}\.\d{2}\.\d{2}$').hasMatch(v) && b.isNotEmpty) {
        return 'v$v.$b';
      }
      if (RegExp(r'^\d{4}\.\d{2}\.\d{2}\.\d{4}$').hasMatch(v)) {
        return 'v$v';
      }
      return b.isEmpty ? v : '$v+$b';
    } catch (_) {
      return '';
    }
  }

  static Future<String> _readModel(String platform) async {
    if (platform != 'android') {
      if (platform == 'macos') return 'Mac';
      if (platform == 'windows') return 'Windows PC';
      if (platform == 'ios') return 'iPhone';
      return '';
    }
    try {
      final m = await _deviceChannel.invokeMethod<String>('model');
      if (m != null && m.trim().isNotEmpty) return m.trim();
    } catch (_) {}
    return 'Android 手机';
  }
}
