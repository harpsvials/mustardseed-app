import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../theme.dart';

/// 网站问答（中文）：与网页共用 Worker /api/chat。
/// 只答本网站内容（含中文英王钦定本）；超纲诚实告知；服务端限流。
class ChatPage extends StatefulWidget {
  const ChatPage({super.key});

  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _Msg {
  final String text;
  final bool user;
  const _Msg(this.text, this.user);
}

class _ChatPageState extends State<ChatPage> {
  static const _endpoint = 'https://zhuzhouchurch.com/api/chat';
  final _controller = TextEditingController();
  final _scroll = ScrollController();
  final List<_Msg> _msgs = [
    const _Msg(
        '您好，我是本站问答助手。可以问我教会简介、信仰告白、讲道、见证、聚会时间，或圣经经文（中文英王钦定本）。我只根据本网站内容回答。',
        false),
  ];
  bool _busy = false;

  static const _chips = [
    '聚会时间是什么时候？',
    '我们信什么？',
    '约翰福音3:16 说什么？',
    '有哪些讲道题目？',
  ];

  @override
  void dispose() {
    _controller.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _toEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 220), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _ask(String q) async {
    q = q.trim();
    if (q.isEmpty || _busy) return;
    setState(() {
      _msgs.add(_Msg(q, true));
      _busy = true;
    });
    _controller.clear();
    _toEnd();
    String answer;
    try {
      final res = await http
          .post(Uri.parse(_endpoint),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({'message': q}))
          .timeout(const Duration(seconds: 60));
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      answer = (data['answer'] ?? '').toString();
      if (answer.isEmpty) answer = '抱歉，暂时无法回答，请稍后再试。';
    } catch (_) {
      answer = '网络好像不太稳定，请稍后再试。';
    }
    if (!mounted) return;
    setState(() {
      _msgs.add(_Msg(answer, false));
      _busy = false;
    });
    _toEnd();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: const Text('网站问答'),
        backgroundColor: AppColors.bg,
        foregroundColor: AppColors.cream,
        elevation: 0,
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text('只回答本网站里的内容',
                  style: TextStyle(fontSize: 12, color: AppColors.creamFaint)),
            ),
          ),
          Expanded(
            child: ListView.builder(
              controller: _scroll,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: _msgs.length + (_busy ? 1 : 0),
              itemBuilder: (context, i) {
                if (i == _msgs.length) return const _Typing();
                final m = _msgs[i];
                return Align(
                  alignment:
                      m.user ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 10),
                    constraints: BoxConstraints(
                        maxWidth: MediaQuery.of(context).size.width * .82),
                    decoration: BoxDecoration(
                      color: m.user ? AppColors.mustard : AppColors.bgRaised,
                      borderRadius: BorderRadius.circular(12),
                      border: m.user ? null : Border.all(color: AppColors.line),
                    ),
                    child: Text(
                      m.text,
                      style: TextStyle(
                        fontSize: 15,
                        height: 1.7,
                        color: m.user ? AppColors.bg : AppColors.cream,
                        fontWeight: m.user ? FontWeight.w600 : FontWeight.w400,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final c in _chips)
                  ActionChip(
                    label: Text(c,
                        style: TextStyle(
                            fontSize: 12.5, color: AppColors.creamDim)),
                    backgroundColor: Colors.transparent,
                    side: BorderSide(color: AppColors.lineStrong),
                    onPressed: _busy ? null : () => _ask(c),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _controller,
                    maxLength: 300,
                    style: TextStyle(fontSize: 15, color: AppColors.cream),
                    decoration: InputDecoration(
                      counterText: '',
                      hintText: '输入关于本网站的问题…',
                      hintStyle: TextStyle(color: AppColors.creamFaint),
                      filled: true,
                      fillColor: AppColors.bgRaised,
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 12),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(999),
                        borderSide: BorderSide(color: AppColors.line),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(999),
                        borderSide: BorderSide(color: AppColors.lineStrong),
                      ),
                    ),
                    onSubmitted: _ask,
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  onPressed: _busy ? null : () => _ask(_controller.text),
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.mustard,
                    foregroundColor: AppColors.bg,
                    disabledBackgroundColor: AppColors.mustard.withValues(alpha: .4),
                  ),
                  icon: const Icon(Icons.send_rounded),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Typing extends StatelessWidget {
  const _Typing();

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.bgRaised,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.line),
        ),
        child: Text('正在回答…',
            style: TextStyle(fontSize: 13, color: AppColors.creamFaint)),
      ),
    );
  }
}