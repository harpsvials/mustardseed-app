import 'package:flutter/material.dart';
import '../theme.dart';
import '../i18n.dart';
import '../data/app_data.dart';
import '../data/api_client.dart';

/// 独立的“我要做见证”页面：首页入口跳转至此，提交到见证留言（page=testimonies）
class TestifyPage extends StatefulWidget {
  final AppData data;

  const TestifyPage({super.key, required this.data});

  @override
  State<TestifyPage> createState() => _TestifyPageState();
}

class _TestifyPageState extends State<TestifyPage> {
  final _nameCtrl = TextEditingController();
  final _contentCtrl = TextEditingController();
  bool _submitting = false;
  String _msg = '';
  bool _msgErr = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _contentCtrl.dispose();
    super.dispose();
  }

  String _t(String zh, String en) => AppLocale.value == 'en' ? en : zh;

  @override
  Widget build(BuildContext context) {
    final hero = widget.data.testify['heroTitle'] ??
        {'zh': '我要做见证', 'en': 'Share Your Testimony'};
    final sub = widget.data.testify['heroSub'];
    final text = widget.data.testify['text'];
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: Text(AppLocale.t(hero)),
        leading: IconButton(
          icon: Icon(Icons.arrow_back, color: AppColors.cream),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 30),
        children: [
          if (sub != null)
            Text(
              AppLocale.t(sub),
              style: TextStyle(
                fontSize: 17,
                color: AppColors.creamDim,
                height: 1.5,
              ),
            ),
          if (text != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.bgCard,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.lineStrong),
              ),
              child: Text(
                AppLocale.t(text),
                style: TextStyle(
                  fontSize: 16,
                  height: 1.75,
                  color: AppColors.cream,
                ),
              ),
            ),
          ],
          const SizedBox(height: 16),
          Container(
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
          const SizedBox(height: 12),
          Text(
            _t('留言会公开显示，请勿填写隐私信息',
                'Comments are public; please do not share private information'),
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12.5, color: AppColors.creamFaint),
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

  InputDecoration _inputDecoration({required String hint}) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(10),
      borderSide: BorderSide(color: AppColors.lineStrong),
    );
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(color: AppColors.creamFaint, fontSize: 14),
      filled: true,
      fillColor: AppColors.cream.withValues(alpha: .05),
      counterText: '',
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      enabledBorder: border,
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: AppColors.mustard, width: 1.4),
      ),
      border: border,
    );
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
      _nameCtrl.clear();
      _contentCtrl.clear();
      setState(() {
        _msg = _t('见证已发送，感谢你的分享', 'Testimony sent, thank you for sharing');
        _msgErr = false;
        _submitting = false;
      });
    } else {
      setState(() {
        _msg = err;
        _msgErr = true;
        _submitting = false;
      });
    }
  }
}
