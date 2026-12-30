import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';

import '../theme.dart';
import '../i18n.dart';
import '../data/app_data.dart';
import '../data/api_client.dart';
import '../widgets/shared.dart';

class TestimoniesPage extends StatefulWidget {
  final AppData data;
  final ValueListenable<int>? writeRequest;

  const TestimoniesPage({super.key, required this.data, this.writeRequest});

  @override
  State<TestimoniesPage> createState() => _TestimoniesPageState();
}

class _TestimoniesPageState extends State<TestimoniesPage> {
  final _formKey = GlobalKey();
  final _nameCtrl = TextEditingController();
  final _contentCtrl = TextEditingController();
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  bool _submitting = false;
  String _msg = '';
  bool _msgErr = false;

  @override
  void initState() {
    super.initState();
    widget.writeRequest?.addListener(_onWriteRequest);
    _load();
  }

  @override
  void didUpdateWidget(covariant TestimoniesPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.writeRequest != widget.writeRequest) {
      oldWidget.writeRequest?.removeListener(_onWriteRequest);
      widget.writeRequest?.addListener(_onWriteRequest);
    }
  }

  @override
  void dispose() {
    widget.writeRequest?.removeListener(_onWriteRequest);
    _nameCtrl.dispose();
    _contentCtrl.dispose();
    super.dispose();
  }

  String _t(String zh, String en) => AppLocale.value == 'en' ? en : zh;

  Future<void> _load({bool silent = false}) async {
    if (!silent && mounted) setState(() => _loading = true);
    final items = await ApiClient.fetchComments(page: 'testimonies');
    if (!mounted) return;
    setState(() {
      _items = items;
      _loading = false;
    });
  }

  void _onWriteRequest() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _formKey.currentContext;
      if (ctx == null) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 380),
        curve: Curves.easeOutCubic,
        alignment: 0.06,
      );
    });
  }

  String _fmtTime(dynamic raw) {
    final s = (raw ?? '').toString();
    if (s.isEmpty) return '';
    final d = DateTime.tryParse(s.contains('Z') ? s : '${s}Z')?.toLocal();
    if (d == null) return s;
    String p(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${p(d.month)}-${p(d.day)} ${p(d.hour)}:${p(d.minute)}';
  }

  Future<void> _submit() async {
    final name = _nameCtrl.text.trim();
    final content = _contentCtrl.text.trim();
    if (name.isEmpty) {
      setState(() {
        _msg = _t('请填写昵称', 'Please enter your name');
        _msgErr = true;
      });
      return;
    }
    if (content.isEmpty) {
      setState(() {
        _msg = _t('请填写见证内容', 'Please enter your testimony');
        _msgErr = true;
      });
      return;
    }
    setState(() {
      _submitting = true;
      _msg = '';
    });
    final err = await ApiClient.postComment(
      name: name,
      content: content,
      page: 'testimonies',
    );
    if (!mounted) return;
    if (err == null) {
      _contentCtrl.clear();
      setState(() {
        _msg = _t('见证已发送，感谢你的分享', 'Testimony sent, thank you for sharing');
        _msgErr = false;
        _submitting = false;
      });
      await _load(silent: true);
    } else {
      setState(() {
        _msg = err;
        _msgErr = true;
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final hero =
        widget.data.testimoniesMeta['heroTitle'] ?? {'zh': '见证', 'en': 'Testimonies'};
    final sub = widget.data.testimoniesMeta['heroSub'];
    return ReaderTextSize(
      headerBuilder: (controls) => HeroHeader(
        title: AppLocale.t(hero),
        sub: AppLocale.t(sub),
        trailing: controls,
      ),
      child: ListView(
        padding: const EdgeInsets.only(top: 16),
        children: [
          for (final p in widget.data.periods) _PeriodCard(period: p),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
            child: Row(
              children: [
                Container(
                  width: 4,
                  height: 18,
                  decoration: BoxDecoration(
                    color: AppColors.mustard,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  _t('见证', 'Testimonies'),
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: AppColors.mustard,
                  ),
                ),
              ],
            ),
          ),
          if (_loading)
            Padding(
              padding: const EdgeInsets.all(28),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.mustard),
              ),
            )
          else if (_items.isEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: Center(
                child: Text(
                  _t('还没有留言，来做第一个分享的人吧',
                      'No messages yet—be the first to share'),
                  style: TextStyle(color: AppColors.creamFaint, fontSize: 14),
                ),
              ),
            )
          else
            for (final item in _items)
              _TestimonyCard(item: item, timeText: _fmtTime(item['created_at'])),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 2, 16, 14),
            child: Text(
              _t('留言会公开显示，请勿填写隐私信息',
                  'Comments are public; please do not share private information'),
              style: TextStyle(fontSize: 12.5, color: AppColors.creamFaint),
            ),
          ),
          Container(
            key: _formKey,
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.bgCard,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.lineStrong),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  _t('分享见证', 'Share a Testimony'),
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: AppColors.cream,
                  ),
                ),
                const SizedBox(height: 14),
                _fieldLabel(_t('昵称', 'Nickname')),
                const SizedBox(height: 6),
                TextField(
                  controller: _nameCtrl,
                  maxLength: 20,
                  style: TextStyle(color: AppColors.cream),
                  decoration: _inputDecoration(
                    hint: _t('怎么称呼你？', 'What should we call you?'),
                    showCounter: false,
                  ),
                ),
                const SizedBox(height: 12),
                _fieldLabel(_t('见证', 'Testimony')),
                const SizedBox(height: 6),
                TextField(
                  controller: _contentCtrl,
                  maxLength: 500,
                  maxLines: 6,
                  minLines: 4,
                  style: TextStyle(color: AppColors.cream, height: 1.6),
                  decoration: _inputDecoration(
                    hint: _t('分享你的经历……（最多 500 字）',
                        'Share your thoughts… (max 500 characters)'),
                    showCounter: false,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _t('每一条分享都会认真被阅读与珍藏',
                      'Every sharing is read and treasured'),
                  style: TextStyle(fontSize: 13, color: AppColors.creamDim),
                ),
                const SizedBox(height: 14),
                FilledButton(
                  onPressed: _submitting ? null : _submit,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.mustard,
                    foregroundColor: AppColors.onAccent,
                    disabledBackgroundColor:
                        AppColors.mustard.withValues(alpha: .5),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    textStyle: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                    ),
                  ),
                  child: _submitting
                      ? SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.onAccent,
                          ),
                        )
                      : Text(_t('发送见证', 'Send Testimony')),
                ),
                if (_msg.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    _msg,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13.5,
                      color: _msgErr ? AppColors.terra : AppColors.mustard,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _fieldLabel(String text) => Text(
        text,
        style: TextStyle(
          fontSize: 13.5,
          fontWeight: FontWeight.w600,
          color: AppColors.creamDim,
        ),
      );

  InputDecoration _inputDecoration({
    required String hint,
    required bool showCounter,
  }) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(10),
      borderSide: BorderSide(color: AppColors.lineStrong),
    );
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(color: AppColors.creamFaint, fontSize: 14),
      filled: true,
      fillColor: AppColors.cream.withValues(alpha: .05),
      counterText: showCounter ? null : '',
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      enabledBorder: border,
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: AppColors.mustard, width: 1.4),
      ),
      border: border,
    );
  }
}

class _TestimonyCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final String timeText;

  const _TestimonyCard({required this.item, required this.timeText});

  @override
  Widget build(BuildContext context) {
    final name = (item['name'] ?? '匿名').toString();
    final content = (item['content'] ?? '').toString();
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.bgCard,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 12,
                backgroundColor: AppColors.mustard.withValues(alpha: .18),
                child: Text(
                  name.isEmpty ? '?' : name.characters.first.toUpperCase(),
                  style: TextStyle(fontSize: 12, color: AppColors.mustard),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  name,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.cream,
                  ),
                ),
              ),
              if (timeText.isNotEmpty)
                Text(
                  timeText,
                  style: TextStyle(fontSize: 12, color: AppColors.creamFaint),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            content,
            style: TextStyle(
              fontSize: 15.5,
              height: 1.7,
              color: AppColors.creamDim,
            ),
          ),
        ],
      ),
    );
  }
}

class _PeriodCard extends StatelessWidget {
  final Period period;

  const _PeriodCard({required this.period});

  @override
  Widget build(BuildContext context) {
    final periodText = AppLocale.t(period.period);
    final sub = AppLocale.t(period.sub);
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.bgCard,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: AppColors.terra.withValues(alpha: .14),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: AppColors.terra.withValues(alpha: .4),
                  ),
                ),
                child: Text(
                  periodText,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.terraSoft,
                  ),
                ),
              ),
              if (sub.isNotEmpty) ...[
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    sub,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: AppColors.creamFaint,
                    ),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 12),
          for (final para in period.paras)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                AppLocale.t(para.cast<String, dynamic>()),
                style: TextStyle(
                  fontSize: 17,
                  height: 1.75,
                  color: AppColors.cream,
                ),
              ),
            ),
        ],
      ),
    );
  }
}