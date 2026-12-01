import 'package:flutter/material.dart';

import '../theme.dart';

/// 芥末 · 色板
///
/// 内嵌到芥菜种 App 后，颜色全部转发给 [AppColors]，
/// 跟随 App 的白天 / 夜晚主题自动切换（首页右上角按钮）。
abstract class Jiamo {
  Jiamo._();

  static Color get bg => AppColors.bg;
  static Color get bgRaised => AppColors.bgRaised;
  static Color get bgCard => AppColors.bgCard;
  static Color get line => AppColors.line;
  static Color get lineStrong => AppColors.lineStrong;
  static Color get cream => AppColors.cream;
  static Color get creamDim => AppColors.creamDim;
  static Color get creamFaint => AppColors.creamFaint;
  static Color get mustard => AppColors.mustard;
  static Color get mustardSoft => AppColors.mustardSoft;
  static Color get sprout => AppColors.sprout;

  /// 贴在芥末黄上的深色文字，两个主题都保持深色。
  static const ink = Color(0xFF14261B);

  static const serif = 'Songti SC';
  static const sans = 'PingFang SC';

  static BoxDecoration card({double radius = 18}) => BoxDecoration(
        color: bgCard,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: line),
      );
}
