import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'theme.dart';
import 'i18n.dart';
import 'data/app_data.dart';
import 'pages/home_page.dart';
import 'pages/qt_page.dart';
import 'pages/sermons_page.dart';
import 'pages/testimonies_page.dart';
import 'pages/discussion_page.dart';
import 'pages/guestbook_page.dart';
import 'pages/prayer_page.dart';
import 'services/audio_controller.dart';
import 'services/notice_fetcher.dart';
import 'services/notification_service.dart';
import 'services/update_checker.dart';
import 'widgets/music_player_bar.dart';

/// 全局数据控制器：内置数据立即可用，GitHub 远程版本成功后热替换
class AppDataController extends ChangeNotifier {
  AppData? _data;
  bool _usingRemote = false;

  AppData? get data => _data;
  bool get usingRemote => _usingRemote;

  Future<void> init() async {
    try {
      _data = await AppData.loadBuiltIn();
    } catch (_) {
      // 兜底：内置数据异常时用空数据渲染，避免启动卡在加载页
      _data = AppData.fromJson({});
    }
    notifyListeners();
    final remote = await AppData.fetchRemote();
    if (remote != null) {
      _data = remote;
      _usingRemote = true;
      notifyListeners();
    }
  }
}

void main() {
  runApp(const MustardSeedApp());
}

class MustardSeedApp extends StatefulWidget {
  const MustardSeedApp({super.key});

  @override
  State<MustardSeedApp> createState() => _MustardSeedAppState();
}

class _MustardSeedAppState extends State<MustardSeedApp> {
  final AppDataController _controller = AppDataController();
  final AudioController _audio = AudioController();
  int _tab = 0;
  final ValueNotifier<int> _writeTick = ValueNotifier<int>(0);
  AppThemeMode _mode = AppThemeMode.festive;
  static const _themeKey = 'ms_theme_mode';
  static const _legacyThemeKey = 'ms_theme_light';

  @override
  void initState() {
    super.initState();
    _controller.init().then((_) => _checkStartupDialogs());
    AppLocale.current.addListener(() => setState(() {}));
    _loadTheme();
  }

  /// 恢复持久化的主题选择；未选择时按设备本地时间自动决定（白天 6:00-17:59 浅色，夜晚深色）
  Future<void> _loadTheme() async {
    try {
      final sp = await SharedPreferences.getInstance();
      AppThemeMode mode;
      final stored = sp.getString(_themeKey);
      if (stored == 'light') {
        mode = AppThemeMode.light;
      } else if (stored == 'festive') {
        mode = AppThemeMode.festive;
      } else if (stored == 'dark') {
        mode = AppThemeMode.dark;
      } else {
        final legacyLight = sp.getBool(_legacyThemeKey);
        if (legacyLight != null) {
          mode = legacyLight ? AppThemeMode.light : AppThemeMode.dark;
        } else {
          // 与网站一致：新安装默认使用新年红主题
          mode = AppThemeMode.festive;
        }
      }
      if (!mounted) return;
      setState(() {
        _mode = mode;
        AppColors.mode = mode;
      });
    } catch (_) {
      AppColors.mode = _mode;
    }
  }

  void _toggleTheme() {
    final next = switch (_mode) {
      AppThemeMode.light => AppThemeMode.dark,
      AppThemeMode.dark => AppThemeMode.festive,
      AppThemeMode.festive => AppThemeMode.light,
    };
    setState(() {
      _mode = next;
      AppColors.mode = next;
    });
    SharedPreferences.getInstance().then((sp) {
      sp.setString(_themeKey, next.name);
    }).catchError((_) {});
  }

  Future<void> _checkStartupDialogs() async {
    // 等首帧稳定后：通知栏推送 → 通知弹窗 → 更新弹窗
    await Future.delayed(const Duration(milliseconds: 600));
    if (!mounted) return;
    final notice = await NoticeFetcher.fetch();
    if (notice != null) {
      // 通知栏级系统推送（每次打开软件强制推送，消息不失效）
      await NotificationService.instance.init();
      final granted = await NotificationService.instance.requestPermission();
      await NotificationService.instance.show(
        notice.title.isEmpty ? '芥菜种教会' : notice.title,
        notice.message,
      );
      // 通知权限未授权时给出引导（iOS 拒绝后需到系统设置开启）
      if (!granted && mounted) {
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('开启通知提醒'),
            content: const Text(
                '为了让您及时收到教会消息，请到 系统设置 → 通知 → 芥菜种教会 中允许通知，然后重新打开本应用。'),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('知道了'),
              ),
            ],
          ),
        );
      }
    }
    if (!mounted) return;
    await NoticeFetcher.showIfAny(context, cached: notice);
    if (!mounted) return;
    await UpdateChecker.showIfAny(context);
  }

  @override
  void dispose() {
    AppLocale.current.removeListener(() => setState(() {}));
    _controller.dispose();
    _audio.dispose();
    _writeTick.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'mustardseed',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      home: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final data = _controller.data;
          if (data == null) {
            return Scaffold(
              body: Center(
                child: CircularProgressIndicator(color: AppColors.mustard),
              ),
            );
          }
          return _Shell(
            data: data,
            audio: _audio,
            usingRemote: _controller.usingRemote,
            tab: _tab,
            onTab: (i) => setState(() => _tab = i),
            onOpenWrite: () {
              setState(() => _tab = 3);
              _writeTick.value++;
            },
            writeRequest: _writeTick,
            onToggleTheme: _toggleTheme,
          );
        },
      ),
    );
  }
}

class _Shell extends StatelessWidget {
  final AppData data;
  final AudioController audio;
  final bool usingRemote;
  final int tab;
  final ValueChanged<int> onTab;
  final VoidCallback onOpenWrite;
  final ValueNotifier<int> writeRequest;
  final VoidCallback onToggleTheme;

  const _Shell({
    required this.data,
    required this.audio,
    required this.usingRemote,
    required this.tab,
    required this.onTab,
    required this.onOpenWrite,
    required this.writeRequest,
    required this.onToggleTheme,
  });

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomePage(data: data, onOpenTab: onTab, onOpenWrite: onOpenWrite),
      SermonsPage(data: data),
      const QtPage(),
      TestimoniesPage(data: data, writeRequest: writeRequest),
      DiscussionPage(data: data),
      GuestbookPage(data: data),
      PrayerPage(data: data),
    ];
    final titles = [
      AppLocale.t(data.nav['home'] as Map? ?? {'zh': '主页', 'en': 'Home'}),
      AppLocale.t(data.nav['sermons'] as Map? ?? {'zh': '讲道', 'en': 'Sermons'}),
      AppLocale.t(data.nav['qt'] as Map? ?? {'zh': 'QT', 'en': 'QT'}),
      AppLocale.t(data.nav['testimonies'] as Map? ?? {'zh': '见证', 'en': 'Testimonies'}),
      AppLocale.t(data.nav['discussion'] as Map? ?? {'zh': '讨论', 'en': 'Discussion'}),
      AppLocale.t(data.nav['guestbook'] as Map? ?? {'zh': '留言', 'en': 'Guestbook'}),
      AppLocale.t(data.nav['prayer'] as Map? ?? {'zh': '祷告墙', 'en': 'Prayer Wall'}),
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(titles[tab]),
        leading: const Padding(
          padding: EdgeInsets.only(left: 14),
          child: Align(
            alignment: Alignment.centerLeft,
            child: _AppLogo(size: 21),
          ),
        ),
        actions: [
          _ThemeButton(onToggle: onToggleTheme),
          _LangButton(data: data),
          const SizedBox(width: 6),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: DecoratedBox(
              decoration: BoxDecoration(gradient: AppColors.pageGradient),
              child: IndexedStack(index: tab, children: pages),
            ),
          ),
          MusicPlayerBar(audio: audio),
        ],
      ),
      bottomNavigationBar: _BottomNav(tab: tab, onTab: onTab, data: data),
    );
  }
}

class _ThemeButton extends StatelessWidget {
  final VoidCallback onToggle;
  const _ThemeButton({required this.onToggle});

  @override
  Widget build(BuildContext context) {
    final mode = AppColors.mode;
    final isEn = AppLocale.value == AppLocale.en;
    final String tooltip;
    final Widget icon;
    switch (mode) {
      case AppThemeMode.light:
        tooltip = isEn ? 'Switch to night mode' : '切换到黑夜模式';
        icon = Icon(Icons.dark_mode_outlined, color: AppColors.cream);
      case AppThemeMode.dark:
        tooltip = isEn ? 'Switch to New Year Red' : '切换到新年红';
        icon = Icon(Icons.light_mode_outlined, color: AppColors.mustardSoft);
      case AppThemeMode.festive:
        tooltip = isEn ? 'Switch to day mode' : '切换到白天模式';
        icon = SizedBox(
          width: 24,
          height: 24,
          child: CustomPaint(
            painter: _LanternIconPainter(color: Color(0xFFFFF6DF)),
          ),
        );
    }
    return IconButton(
      onPressed: onToggle,
      tooltip: tooltip,
      icon: icon,
      color: AppColors.cream,
    );
  }
}

/// 新年红主题按钮上的小灯笼线性图标（不含生肖元素）
class _LanternIconPainter extends CustomPainter {
  final Color color;
  const _LanternIconPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final w = size.width;
    final h = size.height;

    // 顶部挂绳与灯帽
    canvas.drawLine(Offset(w * .5, h * .08), Offset(w * .5, h * .17), p);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * .31, h * .17, w * .38, h * .09),
        Radius.circular(w * .03),
      ),
      p,
    );

    // 灯笼身
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * .5, h * .55),
        width: w * .56,
        height: h * .56,
      ),
      p,
    );
    canvas.drawLine(Offset(w * .42, h * .29), Offset(w * .42, h * .81), p);
    canvas.drawLine(Offset(w * .58, h * .29), Offset(w * .58, h * .81), p);

    // 底座与流苏
    canvas.drawLine(Offset(w * .34, h * .83), Offset(w * .66, h * .83), p);
    canvas.drawLine(Offset(w * .5, h * .83), Offset(w * .5, h * .95), p);
    canvas.drawLine(Offset(w * .42, h * .95), Offset(w * .58, h * .95), p);
  }

  @override
  bool shouldRepaint(covariant _LanternIconPainter oldDelegate) =>
      oldDelegate.color != color;
}

class _LangButton extends StatelessWidget {
  final AppData data;
  const _LangButton({required this.data});

  @override
  Widget build(BuildContext context) {
    final isZh = AppLocale.value == AppLocale.zh;
    return TextButton(
      onPressed: () {
        AppLocale.set(isZh ? AppLocale.en : AppLocale.zh);
      },
      child: Text(
        isZh ? 'EN' : '中文',
        style: TextStyle(
          color: AppColors.isFestive ? const Color(0xFFFFF3C8) : AppColors.mustard,
          fontWeight: FontWeight.w600,
          letterSpacing: .5,
        ),
      ),
    );
  }
}

class _BottomNav extends StatelessWidget {
  final int tab;
  final ValueChanged<int> onTab;
  final AppData data;

  const _BottomNav({required this.tab, required this.onTab, required this.data});

  @override
  Widget build(BuildContext context) {
    final items = [
      _navItem('home'),
      _navItem('sermons'),
      _navItem('qt'),
      _navItem('testimonies'),
      _navItem('discussion'),
      _navItem('guestbook'),
      _navItem('prayer'),
    ];
    return BottomNavigationBar(
      currentIndex: tab,
      onTap: onTab,
      items: items,
    );
  }

  BottomNavigationBarItem _navItem(String key) {
    final map = data.nav[key] as Map? ?? {};
    var label = AppLocale.t(map);
    if (label.isEmpty) {
      final fallback = <String, Map<String, String>>{
        'home': {'zh': '主页', 'en': 'Home'},
        'sermons': {'zh': '讲道', 'en': 'Sermons'},
        'qt': {'zh': 'QT', 'en': 'QT'},
        'testimonies': {'zh': '见证', 'en': 'Testimonies'},
        'discussion': {'zh': '讨论', 'en': 'Discussion'},
        'guestbook': {'zh': '留言', 'en': 'Guestbook'},
        'prayer': {'zh': '祷告墙', 'en': 'Prayer Wall'},
      };
      label = AppLocale.t(fallback[key] ?? {'zh': '', 'en': ''});
    }
    final IconData icon = switch (key) {
      'home' => Icons.home_outlined,
      'sermons' => Icons.menu_book_outlined,
      'qt' => Icons.wb_sunny_outlined,
      'testimonies' => Icons.favorite_border,
      'discussion' => Icons.forum_outlined,
      'guestbook' => Icons.mail_outlined,
      'prayer' => Icons.add_box_outlined,
      _ => Icons.circle,
    };
    final IconData activeIcon = switch (key) {
      'home' => Icons.home,
      'sermons' => Icons.menu_book,
      'qt' => Icons.wb_sunny,
      'testimonies' => Icons.favorite,
      'discussion' => Icons.forum,
      'guestbook' => Icons.mail,
      'prayer' => Icons.add_box,
      _ => Icons.circle,
    };
    return BottomNavigationBarItem(
      icon: Icon(icon),
      activeIcon: AppColors.isFestive
          ? Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFFFF3C8),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(activeIcon, color: const Color(0xFFA9161F)),
            )
          : Icon(activeIcon),
      label: label,
    );
  }
}

/// 新版小树苗 logo（与启动图标一致的幼苗样式）
class _AppLogo extends StatelessWidget {
  final double size;
  const _AppLogo({this.size = 26});

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(size * 0.22),
      child: Image.asset(
        'assets/logo.png',
        width: size,
        height: size,
        fit: BoxFit.cover,
      ),
    );
  }
}
