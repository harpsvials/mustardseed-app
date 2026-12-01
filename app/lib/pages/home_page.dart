import 'package:flutter/material.dart';
import '../theme.dart';
import '../i18n.dart';
import '../data/app_data.dart';
import '../widgets/shared.dart';
import 'about_page.dart';
import 'testify_page.dart';
import '../jiamo/pages/chat_screen.dart';

class HomePage extends StatelessWidget {
  final AppData data;
  final ValueChanged<int>? onOpenTab;

  const HomePage({super.key, required this.data, this.onOpenTab});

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
        Material(
          color: AppColors.bgCard,
          borderRadius: BorderRadius.circular(14),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const JiamoChatScreen())),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.line)),
              child: Row(
                children: [
                  Icon(Icons.auto_awesome_outlined,
                      size: 22, color: AppColors.mustard),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('芥末智能体',
                            style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                                color: AppColors.cream)),
                        const SizedBox(height: 3),
                        Text('芥末 · 只回答这个网站里的内容',
                            style: TextStyle(
                                fontSize: 12.5, color: AppColors.creamDim)),
                      ],
                    ),
                  ),
                  Icon(Icons.arrow_forward_rounded,
                      size: 18, color: AppColors.creamFaint),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 20),
      ],
    );
  }

  void _open(BuildContext context, Map<String, dynamic> card) {
    final href = (card['href'] ?? '').toString();
    switch (href) {
      case 'sermons.html':
        onOpenTab?.call(1);
      case 'qt.html':
        onOpenTab?.call(2);
      case 'testimonies.html':
        onOpenTab?.call(3);
      case 'discussion.html':
        onOpenTab?.call(4);
      case 'about.html':
        Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => AboutPage(data: data)));
      case 'testify.html':
        Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => TestifyPage(data: data)));
      default:
        break;
    }
  }
}

class _HomeCard extends StatelessWidget {
  final Map<String, dynamic> card;
  final VoidCallback onTap;

  const _HomeCard({required this.card, required this.onTap});

  @override
  Widget build(BuildContext context) {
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
                child: Text(
                  no,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.mustard,
                  ),
                ),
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
