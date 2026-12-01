import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../history_store.dart';
import '../models.dart';
import '../theme.dart';
import 'history_screen.dart';
import 'about_screen.dart';

class JiamoChatScreen extends StatefulWidget {
  const JiamoChatScreen({super.key});

  @override
  State<JiamoChatScreen> createState() => _JiamoChatScreenState();
}

class _Msg {
  final String text;
  final bool user;
  final bool pending;
  const _Msg(this.text, this.user, {this.pending = false});
}

class _JiamoChatScreenState extends State<JiamoChatScreen> {
  static const _endpoint = 'https://zhuzhouchurch.com/api/chat';

  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _focus = FocusNode();

  final List<_Msg> _messages = [];
  bool _busy = false;
  int _historyCount = 0;

  static const _suggestions = <String>[
    '教会什么时候开始聚会的？',
    '我们信什么？',
    '有哪些讲道文字稿？',
    '约翰福音 3:16 说什么？',
  ];

  @override
  void initState() {
    super.initState();
    _loadCount();
  }

  Future<void> _loadCount() async {
    await HistoryStore.instance.ensureLoaded();
    if (!mounted) return;
    setState(() => _historyCount = HistoryStore.instance.count);
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
      );
    });
  }

  Future<void> _ask(String raw) async {
    final q = raw.trim();
    if (q.isEmpty || _busy) return;
    HapticFeedback.selectionClick();
    setState(() {
      _messages.add(_Msg(q, true));
      _messages.add(const _Msg('', false, pending: true));
      _busy = true;
    });
    _input.clear();
    _scrollToEnd();

    String answer;
    try {
      final res = await http
          .post(
            Uri.parse(_endpoint),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'message': q}),
          )
          .timeout(const Duration(seconds: 60));
      final data = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      answer = (data['answer'] ?? '').toString().trim();
      if (answer.isEmpty) answer = '抱歉，这次没有查到内容，请换个问法再试一次。';
    } catch (_) {
      answer = '网络好像不太稳定，请稍后再试。';
    }
    if (!mounted) return;

    setState(() {
      _messages.removeLast();
      _messages.add(_Msg(answer, false));
      _busy = false;
    });
    _scrollToEnd();

    final record = ChatRecord(
      id: '${DateTime.now().microsecondsSinceEpoch}',
      question: q,
      answer: answer,
      at: DateTime.now(),
    );
    await HistoryStore.instance.add(record);
    if (!mounted) return;
    setState(() => _historyCount = HistoryStore.instance.count);
  }

  Future<void> _openHistory() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const HistoryScreen()),
    );
    _loadCount();
  }

  void _openAbout() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const AboutScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: RadialGradient(
            center: const Alignment(0, -1.05),
            radius: 1.15,
            colors: [Jiamo.mustard.withValues(alpha: .16), Jiamo.bg.withValues(alpha: 0)],
            stops: const [0, 0.62],
          ),
        ),
        child: SafeArea(
          bottom: false,
          child: Column(
            children: [
              _header(),
              Expanded(
                child: _messages.isEmpty ? _empty() : _list(),
              ),
              _composer(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _header() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(6, 10, 8, 8),
      child: Row(
        children: [
          if (Navigator.of(context).canPop())
            _iconButton(
              icon: Icons.arrow_back_rounded,
              tooltip: '返回',
              onTap: () => Navigator.of(context).pop(),
            ),
          _avatar(size: 40, ring: true),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      '芥末',
                      style: TextStyle(
                        fontFamily: Jiamo.serif,
                        fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                        color: Jiamo.cream,
                        letterSpacing: 2,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                      decoration: BoxDecoration(
                        color: Jiamo.mustard.withValues(alpha: .14),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Jiamo.lineStrong),
                      ),
                      child: Text(
                        '智能体',
                        style: TextStyle(fontSize: 10, color: Jiamo.mustard, letterSpacing: 1),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  '芥菜种',
                  style: TextStyle(fontSize: 11.5, color: Jiamo.creamFaint, letterSpacing: .3),
                ),
              ],
            ),
          ),
          _iconButton(
            icon: Icons.history_rounded,
            badge: _historyCount,
            tooltip: '问答记录',
            onTap: _openHistory,
          ),
          _iconButton(
            icon: Icons.more_horiz_rounded,
            tooltip: '关于芥末',
            onTap: _openAbout,
          ),
        ],
      ),
    );
  }

  Widget _iconButton({
    required IconData icon,
    required String tooltip,
    required VoidCallback onTap,
    int badge = 0,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(24),
        child: SizedBox(
          width: 44,
          height: 44,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Icon(icon, size: 21, color: Jiamo.creamDim),
              if (badge > 0)
                Positioned(
                  right: 7,
                  top: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                    constraints: const BoxConstraints(minWidth: 16),
                    decoration: BoxDecoration(
                      color: Jiamo.mustard,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      badge > 99 ? '99+' : '$badge',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 9.5,
                        height: 1.35,
                        fontWeight: FontWeight.w700,
                        color: Jiamo.ink,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _avatar({double size = 34, bool ring = false}) {
    return Container(
      width: size,
      height: size,
      padding: EdgeInsets.all(ring ? 2 : 0),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: Jiamo.bgRaised,
        border: ring ? Border.all(color: Jiamo.lineStrong) : null,
      ),
      child: ClipOval(
        child: Image.asset(
          'assets/jiamo.png',
          fit: BoxFit.cover,
          alignment: const Alignment(0, -0.12),
          filterQuality: FilterQuality.medium,
        ),
      ),
    );
  }

  Widget _empty() {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(22, 14, 22, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: SizedBox(
              width: 168,
              height: 168,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Container(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: Jiamo.mustard.withValues(alpha: .18),
                          blurRadius: 42,
                          spreadRadius: 6,
                        ),
                      ],
                    ),
                  ),
                  ClipOval(
                    child: Image.asset(
                      'assets/jiamo.png',
                      width: 156,
                      height: 156,
                      fit: BoxFit.cover,
                      alignment: const Alignment(0, -0.45),
                      filterQuality: FilterQuality.medium,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            '我是芥末',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: Jiamo.serif,
              fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
              fontSize: 24,
              letterSpacing: 3,
              fontWeight: FontWeight.w700,
              color: Jiamo.cream,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            '芥菜种教会的智能体。教会简介、信仰告白、讲道文字稿、见证、聚会时间，\n或者一节经文，都可以问我。我只依据网站里的内容回答。',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, height: 1.9, color: Jiamo.creamDim),
          ),
          const SizedBox(height: 22),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            alignment: WrapAlignment.center,
            children: [
              for (final s in _suggestions)
                ActionChip(
                  label: Text(s, style: const TextStyle(fontSize: 12.5)),
                  labelStyle: TextStyle(color: Jiamo.creamDim),
                  backgroundColor: Colors.transparent,
                  side: BorderSide(color: Jiamo.lineStrong),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(20),
                  ),
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  onPressed: () => _ask(s),
                ),
            ],
          ),
          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(
              color: Jiamo.bgCard.withValues(alpha: .7),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Jiamo.line),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.lock_outline_rounded, size: 14, color: Jiamo.sprout),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '你问过的每一句都只留在这台手机上，按日期归档，可以随时自己删掉。',
                    style: TextStyle(fontSize: 11.5, height: 1.7, color: Jiamo.creamFaint),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _list() {
    return ListView.builder(
      controller: _scroll,
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
      itemCount: _messages.length,
      itemBuilder: (context, i) {
        final m = _messages[i];
        if (m.pending) return _typingBubble();
        return _bubble(m);
      },
    );
  }

  Widget _typingBubble() {
    return Padding(
      padding: const EdgeInsets.only(top: 10, bottom: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _avatar(),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: Jiamo.bgRaised,
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(6),
                topRight: Radius.circular(16),
                bottomLeft: Radius.circular(16),
                bottomRight: Radius.circular(16),
              ),
              border: Border.all(color: Jiamo.line),
            ),
            child: const _Dots(),
          ),
        ],
      ),
    );
  }

  Widget _bubble(_Msg m) {
    final mine = m.user;
    return Padding(
      padding: EdgeInsets.only(top: 10, bottom: mine ? 0 : 2),
      child: Row(
        mainAxisAlignment: mine ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!mine) ...[_avatar(), const SizedBox(width: 8)],
          Flexible(
            child: GestureDetector(
              onLongPress: () {
                Clipboard.setData(ClipboardData(text: m.text));
                HapticFeedback.mediumImpact();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('已复制'),
                    behavior: SnackBarBehavior.floating,
                    duration: Duration(milliseconds: 1200),
                  ),
                );
              },
              child: Container(
                constraints: BoxConstraints(
                  maxWidth: MediaQuery.of(context).size.width * 0.76,
                ),
                padding: const EdgeInsets.fromLTRB(14, 11, 14, 12),
                decoration: BoxDecoration(
                  color: mine ? Jiamo.mustard : Jiamo.bgRaised,
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(mine ? 16 : 6),
                    topRight: Radius.circular(mine ? 6 : 16),
                    bottomLeft: const Radius.circular(16),
                    bottomRight: const Radius.circular(16),
                  ),
                  border: mine ? null : Border.all(color: Jiamo.line),
                ),
                child: SelectableText(
                  m.text,
                  style: TextStyle(
                    fontSize: 15,
                    height: 1.75,
                    color: mine ? Jiamo.ink : Jiamo.cream,
                    fontWeight: mine ? FontWeight.w500 : FontWeight.w400,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _composer() {
    return Container(
      padding: EdgeInsets.fromLTRB(14, 10, 14, 10 + MediaQuery.of(context).padding.bottom),
      decoration: BoxDecoration(
        color: Jiamo.bg.withValues(alpha: .92),
        border: Border(top: BorderSide(color: Jiamo.line)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Container(
              constraints: const BoxConstraints(minHeight: 46),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: Jiamo.bgRaised,
                borderRadius: BorderRadius.circular(23),
                border: Border.all(color: Jiamo.line),
              ),
              child: TextField(
                controller: _input,
                focusNode: _focus,
                minLines: 1,
                maxLines: 4,
                maxLength: 300,
                textInputAction: TextInputAction.send,
                onSubmitted: _ask,
                style: TextStyle(fontSize: 15, color: Jiamo.cream, height: 1.6),
                cursorColor: Jiamo.mustard,
                decoration: InputDecoration(
                  counterText: '',
                  isDense: true,
                  border: InputBorder.none,
                  hintText: '问芥末一个问题…',
                  hintStyle: TextStyle(fontSize: 15, color: Jiamo.creamFaint),
                  contentPadding: const EdgeInsets.symmetric(vertical: 13),
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          GestureDetector(
            onTap: _busy ? null : () => _ask(_input.text),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: _busy ? Jiamo.mustard.withValues(alpha: .35) : Jiamo.mustard,
              ),
              child: Icon(
                Icons.arrow_upward_rounded,
                size: 22,
                color: Jiamo.ink.withValues(alpha: _busy ? .5 : 1),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Dots extends StatefulWidget {
  const _Dots();

  @override
  State<_Dots> createState() => _DotsState();
}

class _DotsState extends State<_Dots> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (context, _) {
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: List.generate(3, (i) {
            final t = (_c.value + i * .18) % 1.0;
            final o = 0.25 + 0.75 * (t < .5 ? t * 2 : (1 - t) * 2);
            return Container(
              margin: const EdgeInsets.symmetric(horizontal: 2.5),
              width: 6,
              height: 6,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Jiamo.creamFaint.withValues(alpha: o.clamp(0.2, 1.0)),
              ),
            );
          }),
        );
      },
    );
  }
}
