import 'package:flutter/material.dart';

/// 芥菜种 mustardseed 色板（对齐 src/site.css）
/// 支持白天 / 黑夜 / 新年红三套主题：设置 [AppColors.mode] 后全局取色自动跟随。
enum AppThemeMode { light, dark, festive }

abstract class AppColors {
  AppColors._();

  /// 当前主题模式（由 main.dart 切换时设置）
  static AppThemeMode mode = AppThemeMode.dark;

  /// 明亮主题（白天）
  static bool get isLight => mode == AppThemeMode.light;

  /// 新年红主题
  static bool get isFestive => mode == AppThemeMode.festive;

  // —— 暗色（默认，对齐 --bg 等）——
  static const _bgD = Color(0xFF16281C); // --bg
  static const _bgRaisedD = Color(0xFF1D3526); // --bg-raised
  static const _bgCardD = Color(0xFF1A3122); // --bg-card
  static const _mustardD = Color(0xFFE0AE33); // --mustard
  static const _mustardSoftD = Color(0xFFF0C868); // --mustard-soft
  static const _terraD = Color(0xFFD98E5A); // --terra
  static const _terraSoftD = Color(0xFFE8B088);
  static const _sproutD = Color(0xFF8FBF5F); // --sprout
  static const _creamD = Color(0xFFF3EBD8); // --cream
  static const _creamDimD = Color(0xB8F3EBD8); // rgba(243,235,216,.72)
  static const _creamFaintD = Color(0x6BF3EBD8); // rgba(243,235,216,.42)
  static const _lineD = Color(0x29E0AE33); // rgba(224,174,51,.16)
  static const _lineStrongD = Color(0x4DE0AE33); // rgba(224,174,51,.30)

  // —— 明亮（html[data-theme=light] 对齐）——
  static const _bgL = Color(0xFFF6F0E2); // --bg
  static const _bgRaisedL = Color(0xFFEFE8D6); // --bg-raised
  static const _bgCardL = Color(0xFFFFFDF7); // --bg-card
  static const _mustardL = Color(0xFFB98A1C); // --mustard
  static const _mustardSoftL = Color(0xFFC79A2E); // --mustard-soft
  static const _terraL = Color(0xFFC87B45); // --terra
  static const _terraSoftL = Color(0xFFD6935E);
  static const _sproutL = Color(0xFF6E9A45); // --sprout
  static const _creamL = Color(0xFF24301B); // --cream
  static const _creamDimL = Color(0xB824301B); // rgba(36,48,27,.72)
  static const _creamFaintL = Color(0x6B24301B); // rgba(36,48,27,.42)
  static const _lineL = Color(0x38B08A2A); // rgba(176,138,42,.22)
  static const _lineStrongL = Color(0x6BB08A2A); // rgba(176,138,42,.42)

  // —— 新年红（导航大红，正文白底，其余沿用白天主题）——
  static const navRed = Color(0xFFC9171F); // 导航栏大红
  static const _bgF = Color(0xFFFFFFFF); // --bg 白底
  static const _bgRaisedF = Color(0xFFF8F3E8); // --bg-raised
  static const _bgCardF = Color(0xFFFFFFFF); // --bg-card
  static const _mustardF = Color(0xFFB8161E); // --mustard
  static const _mustardSoftF = Color(0xFFC8242A); // --mustard-soft
  static const _terraF = Color(0xFFC24433); // --terra
  static const _terraSoftF = Color(0xFFCF5A46);
  static const _sproutF = Color(0xFF6E9A45); // --sprout
  static const _creamF = Color(0xFF4A1C1A); // --cream 红褐墨色
  static const _creamDimF = Color(0xC74A1C1A); // rgba(74,28,26,.78)
  static const _creamFaintF = Color(0x8A4A1C1A); // rgba(74,28,26,.54)
  static const _lineF = Color(0x2EC9171F); // rgba(201,23,31,.18)
  static const _lineStrongF = Color(0x61C9171F); // rgba(201,23,31,.38)

  static Color get bg => switch (mode) {
        AppThemeMode.light => _bgL,
        AppThemeMode.festive => _bgF,
        AppThemeMode.dark => _bgD,
      };
  static Color get bgRaised => switch (mode) {
        AppThemeMode.light => _bgRaisedL,
        AppThemeMode.festive => _bgRaisedF,
        AppThemeMode.dark => _bgRaisedD,
      };
  static Color get bgCard => switch (mode) {
        AppThemeMode.light => _bgCardL,
        AppThemeMode.festive => _bgCardF,
        AppThemeMode.dark => _bgCardD,
      };
  static Color get mustard => switch (mode) {
        AppThemeMode.light => _mustardL,
        AppThemeMode.festive => _mustardF,
        AppThemeMode.dark => _mustardD,
      };
  static Color get mustardSoft => switch (mode) {
        AppThemeMode.light => _mustardSoftL,
        AppThemeMode.festive => _mustardSoftF,
        AppThemeMode.dark => _mustardSoftD,
      };
  static Color get terra => switch (mode) {
        AppThemeMode.light => _terraL,
        AppThemeMode.festive => _terraF,
        AppThemeMode.dark => _terraD,
      };
  static Color get terraSoft => switch (mode) {
        AppThemeMode.light => _terraSoftL,
        AppThemeMode.festive => _terraSoftF,
        AppThemeMode.dark => _terraSoftD,
      };
  static Color get sprout => switch (mode) {
        AppThemeMode.light => _sproutL,
        AppThemeMode.festive => _sproutF,
        AppThemeMode.dark => _sproutD,
      };
  static Color get cream => switch (mode) {
        AppThemeMode.light => _creamL,
        AppThemeMode.festive => _creamF,
        AppThemeMode.dark => _creamD,
      };
  static Color get creamDim => switch (mode) {
        AppThemeMode.light => _creamDimL,
        AppThemeMode.festive => _creamDimF,
        AppThemeMode.dark => _creamDimD,
      };
  static Color get creamFaint => switch (mode) {
        AppThemeMode.light => _creamFaintL,
        AppThemeMode.festive => _creamFaintF,
        AppThemeMode.dark => _creamFaintD,
      };
  static Color get line => switch (mode) {
        AppThemeMode.light => _lineL,
        AppThemeMode.festive => _lineF,
        AppThemeMode.dark => _lineD,
      };
  static Color get lineStrong => switch (mode) {
        AppThemeMode.light => _lineStrongL,
        AppThemeMode.festive => _lineStrongF,
        AppThemeMode.dark => _lineStrongD,
      };

  /// 强调按钮上的文字/图标颜色
  static Color get onAccent =>
      isFestive ? const Color(0xFFFFF6EE) : const Color(0xFF24301B);

  /// 页面背景渐变（新年红改为白底，不再使用红金渐变）
  static LinearGradient? get pageGradient => null;
}

ThemeData buildAppTheme() {
  final isBright = AppColors.isLight || AppColors.isFestive;
  final base = ThemeData(
    useMaterial3: true,
    brightness: isBright ? Brightness.light : Brightness.dark,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.mustard,
      brightness: isBright ? Brightness.light : Brightness.dark,
      primary: AppColors.mustard,
      secondary: AppColors.terra,
      tertiary: AppColors.sprout,
      surface: AppColors.bg,
    ),
    scaffoldBackgroundColor: AppColors.bg,
    splashFactory: InkSparkle.splashFactory,
  );
  return base.copyWith(
    appBarTheme: AppBarTheme(
      backgroundColor: AppColors.isFestive ? AppColors.navRed : AppColors.bgRaised,
      foregroundColor: AppColors.isFestive ? const Color(0xFFFFF6DF) : AppColors.cream,
      elevation: 0,
      centerTitle: true,
      shape: AppColors.isFestive
          ? Border(bottom: BorderSide(color: AppColors.lineStrong))
          : null,
      titleTextStyle: TextStyle(
        color: AppColors.isFestive ? const Color(0xFFFFF6DF) : AppColors.cream,
        fontSize: 17,
        fontWeight: FontWeight.w600,
        letterSpacing: .5,
      ),
    ),
    bottomNavigationBarTheme: BottomNavigationBarThemeData(
      backgroundColor: AppColors.isFestive ? AppColors.navRed : AppColors.bgRaised,
      selectedItemColor: AppColors.isFestive ? const Color(0xFFFFF3C8) : AppColors.mustard,
      unselectedItemColor: AppColors.isFestive ? const Color(0xB8FFF6DF) : AppColors.creamFaint,
      type: BottomNavigationBarType.fixed,
      selectedLabelStyle: TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
      unselectedLabelStyle: TextStyle(fontSize: 11),
    ),
    cardTheme: CardThemeData(
      color: AppColors.bgCard,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: AppColors.isFestive ? AppColors.lineStrong : AppColors.line),
      ),
    ),
    dividerTheme: DividerThemeData(color: AppColors.line),
    textTheme: base.textTheme.apply(
      bodyColor: AppColors.cream,
      displayColor: AppColors.cream,
    ),
  );
}
