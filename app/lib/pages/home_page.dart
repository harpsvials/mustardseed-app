import 'package:flutter/material.dart';
import '../theme.dart';
import '../i18n.dart';
import '../data/app_data.dart';
import '../widgets/shared.dart';
import 'about_page.dart';
import 'testify_page.dart';

class HomePage extends StatelessWidget {
  final AppData data;
  final ValueChanged<int>? onOpenTab;
  const HomePage({
    super.key,
    required this.data,
    this.onOpenTab,
  });

  @override
  Widget build(BuildContext context) {
    final hero = data.home['heroTitle'] ?? {'zh': '主页', 'en': 'Home'};
    final heroSub = data.home['heroSub'] ?? {'zh': '', 'en': ''};
    final cards =
        (data.home['cards'] as List?)?.cast<Map<String, dynamic>>() ?? [];

    return ListView(
      padding: EdgeInsets.zero,
      children: [
        HeroHeader(
          title: AppLocale.t(hero),
          sub: AppLocale.t(heroSub),
        ),
        const SizedBox(height: 16),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: LayoutBuilder(
            builder: (context, constraints) {
              // 宽屏三列、窄屏两列；桌面上同时压低卡片高度，避免出现大片空白
              final wide = constraints.maxWidth >= 900;
              return GridView.count(
                crossAxisCount: wide ? 3 : 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: wide ? 1.75 : 1.35,
                children: [
                  for (final card in cards)
                    _HomeCard(card: card, onTap: () => _open(context, card)),
                ],
              );
            },
          ),
        ),
        const SizedBox(height: 12),
        const SizedBox(height: 20),
      ],
    );
  }

  void _open(BuildContext context, Map<String, dynamic> card) {
    final href = (card['href'] ?? '').toString();
    if (href == 'testify.html' || href == 'testimonies.html#write') {
      Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => TestifyPage(data: data)));
      return;
    }
    switch (href) {
      case 'sermons.html':
        onOpenTab?.call(1);
      case 'qt.html':
        onOpenTab?.call(2);
      case 'testimonies.html':
        onOpenTab?.call(3);
      case 'discussion.html':
        onOpenTab?.call(4);
      case 'guestbook.html':
        onOpenTab?.call(5);
      case 'prayer.html':
        onOpenTab?.call(6);
      case 'about.html':
        Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => AboutPage(data: data)));
      default:
        break;
    }
  }
}

IconData _homeIcon(String href) {
  if (href.startsWith('about.html')) return Icons.church_outlined;
  if (href.startsWith('sermons.html')) return Icons.menu_book;
  if (href.startsWith('qt.html')) return Icons.wb_sunny;
  if (href.startsWith('testify.html') || href.startsWith('testimonies.html#write')) {
    return Icons.edit_outlined;
  }
  if (href.startsWith('testimonies.html')) return Icons.favorite;
  if (href.startsWith('discussion.html')) return Icons.forum;
  if (href.startsWith('prayer.html')) return Icons.add_box_outlined;
  if (href.startsWith('guestbook.html')) return Icons.mail_outlined;
  return Icons.circle_outlined;
}

class _HomeCard extends StatelessWidget {
  final Map<String, dynamic> card;
  final VoidCallback onTap;

  const _HomeCard({required this.card, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final href = (card['href'] ?? '').toString();
    final no = (card['no'] ?? '').toString();
    final title = AppLocale.t(
        (card['title'] as Map?)?.cast<String, dynamic>() ?? {});
    final summary = AppLocale.t(
        (card['summary'] as Map?)?.cast<String, dynamic>() ?? {});
    return Material(
      color: AppColors.bgCard,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.line),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.mustard.withValues(alpha: .14),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                          color: AppColors.mustard.withValues(alpha: .35)),
                    ),
                    child: Icon(_homeIcon(href),
                        size: 18, color: AppColors.mustard),
                  ),
                  const Spacer(),
                  Text(
                    no,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.creamFaint,
                      letterSpacing: .5,
                    ),
                  ),
                ],
              ),
              const Spacer(),
              Text(
                title,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: AppColors.cream,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                summary,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 17,
                  color: AppColors.creamFaint,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}