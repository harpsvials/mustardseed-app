import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 18, color: Jiamo.creamDim),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          '关于芥末',
          style: TextStyle(
            fontFamily: Jiamo.serif,
            fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
            fontSize: 17,
            letterSpacing: 1.5,
            color: Jiamo.cream,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 34),
        children: [
          const SizedBox(height: 8),
          Center(
            child: Container(
              width: 150,
              height: 150,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: Jiamo.lineStrong),
                boxShadow: [
                  BoxShadow(
                    color: Jiamo.mustard.withValues(alpha: .16),
                    blurRadius: 40,
                    spreadRadius: 4,
                  ),
                ],
              ),
              clipBehavior: Clip.antiAlias,
              child: Image.asset(
                'assets/jiamo.png',
                fit: BoxFit.cover,
                alignment: const Alignment(0, -0.2),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            '芥末',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: Jiamo.serif,
              fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
              fontSize: 26,
              letterSpacing: 5,
              fontWeight: FontWeight.w700,
              color: Jiamo.cream,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '芥菜种教会的智能体',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12.5, letterSpacing: 1.2, color: Jiamo.mustard),
          ),
          const SizedBox(height: 22),
          _para(
            '她是一个住在你手机里的教会小助手。头顶长着一棵芥菜种的小树苗——那是耶稣说过的、'
            '长大能成为树的信心。你问教会的事，她照着教会已经写下来的内容回答你。',
          ),
          const SizedBox(height: 18),
          _sectionTitle('可以问她什么'),
          _bullet('教会的来历、异象、核心价值与十二项信仰告白'),
          _bullet('每一篇讲道文字稿：经文、摘要与全文'),
          _bullet('医治见证、交流讨论题目、聚会与联系方式'),
          _bullet('圣经经文（中文英王钦定本）'),
          const SizedBox(height: 18),
          _sectionTitle('她怎么回答'),
          _para(
            '芥末不凭自己的想象说话。她只在芥菜种网站的资料里找答案，找到多少说多少；'
            '网站里没有的，她会直接告诉你没有，不会编一个出来。',
          ),
          const SizedBox(height: 18),
          _sectionTitle('你问过的话，留在你手里'),
          _para(
            '每一句问答都只保存在这台设备上，按日期归档，随时可以一条一条删掉，也可以一次清空。'
            '没有账号，记录不会上传、也不会同步到别的设备。'
            '只有你正在问的这一句，会发给教会的服务器去查答案，和网站上的问答一样。',
          ),
          const SizedBox(height: 18),
          _sectionTitle('内容来源'),
          _para('zhuzhouchurch.com —— 芥菜种教会的网站。讲道、见证与介绍都以那里为准。'),
          const SizedBox(height: 24),
          Center(
            child: GestureDetector(
              onTap: () {
                Clipboard.setData(const ClipboardData(text: 'https://zhuzhouchurch.com'));
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('网址已复制'),
                    behavior: SnackBarBehavior.floating,
                    duration: Duration(milliseconds: 1200),
                  ),
                );
              },
              child: Text(
                '访问芥菜种网站  ↗',
                style: TextStyle(
                  fontSize: 13,
                  color: Jiamo.mustard,
                  decoration: TextDecoration.underline,
                  decorationColor: Jiamo.lineStrong,
                ),
              ),
            ),
          ),
          const SizedBox(height: 26),
          Center(
            child: Text(
              '芥末 · 1.0.0\nmade for 芥菜种教会',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11, height: 1.8, color: Jiamo.creamFaint),
            ),
          ),
        ],
      ),
    );
  }

  Widget _sectionTitle(String t) => Padding(
        padding: const EdgeInsets.only(bottom: 8, top: 2),
        child: Row(
          children: [
            Container(width: 3, height: 13, color: Jiamo.mustard),
            const SizedBox(width: 8),
            Text(
              t,
              style: TextStyle(
                fontSize: 13.5,
                letterSpacing: 1,
                fontWeight: FontWeight.w600,
                color: Jiamo.cream,
              ),
            ),
          ],
        ),
      );

  Widget _bullet(String t) => Padding(
        padding: const EdgeInsets.only(bottom: 7, left: 2),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 7, right: 9),
              child: Container(
                width: 4,
                height: 4,
                decoration: BoxDecoration(shape: BoxShape.circle, color: Jiamo.sprout),
              ),
            ),
            Expanded(
              child: Text(
                t,
                style: TextStyle(fontSize: 13.5, height: 1.8, color: Jiamo.creamDim),
              ),
            ),
          ],
        ),
      );

  Widget _para(String t) => Text(
        t,
        style: TextStyle(fontSize: 13.5, height: 1.95, color: Jiamo.creamDim),
      );
}
