import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// 芥末 · 色板
/// 白天 / 夜晚两套颜色，切换 [toggle] 后全局取色自动跟随。
abstract class Jiamo {
  Jiamo._();

  static const _prefKey = 'jiamo.theme.light';

  /// 当前是否白天（浅色）主题
  static final ValueNotifier<bool> lightMode = ValueNotifier<bool>(false);

  static bool get isLight => lightMode.value;

  /// 启动时决定主题：用户手动选过就沿用，否则按本地时间（6:00–17:59 白天）
  static Future<void> restore() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final saved = sp.getBool(_prefKey);
      if (saved != null) {
        lightMode.value = saved;
        return;
      }
    } catch (_) {}
    final h = DateTime.now().hour;
    lightMode.value = h >= 6 && h < 18;
  }

  static Future<void> toggle() async {
    lightMode.value = !lightMode.value;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setBool(_prefKey, lightMode.value);
    } catch (_) {}
  }

  // —— 夜晚 ——
  static const _bgD = Color(0xFF16281C);
  static const _bgRaisedD = Color(0xFF1D3526);
  static const _bgCardD = Color(0xFF1A3122);
  static const _lineD = Color(0x29E0AE33);
  static const _lineStrongD = Color(0x4DE0AE33);
  static const _creamD = Color(0xFFF3EBD8);
  static const _creamDimD = Color(0xB8F3EBD8);
  static const _creamFaintD = Color(0x6BF3EBD8);
  static const _mustardD = Color(0xFFE0AE33);
  static const _mustardSoftD = Color(0xFFF0C868);
  static const _sproutD = Color(0xFF8FBF5F);

  // —— 白天（对齐站点 html[data-theme=light]）——
  static const _bgL = Color(0xFFF6F0E2);
  static const _bgRaisedL = Color(0xFFEFE8D6);
  static const _bgCardL = Color(0xFFFFFDF7);
  static const _lineL = Color(0x38B08A2A);
  static const _lineStrongL = Color(0x6BB08A2A);
  static const _creamL = Color(0xFF24301B);
  static const _creamDimL = Color(0xB824301B);
  static const _creamFaintL = Color(0x6B24301B);
  static const _mustardL = Color(0xFFB98A1C);
  static const _mustardSoftL = Color(0xFFC79A2E);
  static const _sproutL = Color(0xFF6E9A45);

  static Color get bg => isLight ? _bgL : _bgD;
  static Color get bgRaised => isLight ? _bgRaisedL : _bgRaisedD;
  static Color get bgCard => isLight ? _bgCardL : _bgCardD;
  static Color get line => isLight ? _lineL : _lineD;
  static Color get lineStrong => isLight ? _lineStrongL : _lineStrongD;
  static Color get cream => isLight ? _creamL : _creamD;
  static Color get creamDim => isLight ? _creamDimL : _creamDimD;
  static Color get creamFaint => isLight ? _creamFaintL : _creamFaintD;
  static Color get mustard => isLight ? _mustardL : _mustardD;
  static Color get mustardSoft => isLight ? _mustardSoftL : _mustardSoftD;
  static Color get sprout => isLight ? _sproutL : _sproutD;

  /// 贴在芥末黄上的深色文字，两个主题都保持深色。
  static const ink = Color(0xFF14261B);

  static const serif = 'Songti SC';
  static const sans = 'PingFang SC';

  static ThemeData theme() {
    final base = isLight
        ? ThemeData.light(useMaterial3: true)
        : ThemeData.dark(useMaterial3: true);
    return ThemeData(
      useMaterial3: true,
      brightness: isLight ? Brightness.light : Brightness.dark,
      scaffoldBackgroundColor: bg,
      fontFamily: kIsWeb ? null : sans,
      colorScheme: base.colorScheme.copyWith(
        primary: mustard,
        secondary: sprout,
        surface: bgCard,
        onSurface: cream,
      ),
      textTheme: base.textTheme.apply(
        bodyColor: cream,
        displayColor: cream,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
      ),
      splashColor: mustard.withValues(alpha: .08),
      highlightColor: mustard.withValues(alpha: .05),
    );
  }

  static BoxDecoration card({double radius = 18}) => BoxDecoration(
        color: bgCard,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: line),
      );
}
