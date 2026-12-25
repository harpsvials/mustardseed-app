import 'package:flutter/material.dart';
import '../theme.dart';
import '../i18n.dart';
import '../data/app_data.dart';
import '../data/api_client.dart';
import '../widgets/shared.dart';

class GuestbookPage extends StatefulWidget {
  final AppData data;

  const GuestbookPage({super.key, required this.data});

  @override
  State<GuestbookPage> createState() => _GuestbookPageState();
}

class _GuestbookPageState extends State<GuestbookPage> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final items = await ApiClient.fetchComments(page: 'guestbook');
    if (mounted) {
      setState(() {
        _items = items;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final hero = widget.data.guestbook['heroTitle'] ??
        {'zh': '留下你的分享', 'en': 'Leave your sharing'};
    final sub = widget.data.guestbook['heroSub'];
    return ListView(
      padding: EdgeInsets.zero,
      children: [
        HeroHeader(
          title: AppLocale.t(hero),
          sub: AppLocale.t(sub),
          trailing: ComposeButton(onPressed: _compose),
        ),
        const SizedBox(height: 16),
        if (_loading)
          Padding(
            padding: EdgeInsets.all(40),
            child: Center(
              child: CircularProgressIndicator(color: AppColors.mustard),
            ),
          )
        else if (_items.isEmpty)
          Padding(
            padding: EdgeInsets.all(40),
            child: Center(
              child: Text(
                '还没有留言，来做第一个分享的人',
                style: TextStyle(color: AppColors.creamFaint, fontSize: 14),
              ),
            ),
          )
        else
          for (final item in _items)
            _CommentCard(item: item, onReply: () => _reply(item)),
        const SizedBox(height: 20),
      ],
    );
  }

  String _t(String zh, String en) => AppLocale.value == 'en' ? en : zh;

  Future<void> _compose() async {
    final nameCtrl = TextEditingController();
    final contentCtrl = TextEditingController();
    final result = await showDialog<_ComposeResult>(
      context: context,
      builder: (ctx) => _ComposeDialog(
        nameCtrl: nameCtrl,
        contentCtrl: contentCtrl,
        title: _t('留下你的分享', 'Leave your sharing'),
        nameLabel: _t('名字', 'Name'),
        contentLabel: _t('内容', 'Message'),
        submitLabel: _t('提交', 'Submit'),
        cancelLabel: _t('取消', 'Cancel'),
      ),
    );
    if (result == null) return;
    if (!mounted) return;
    final err = await ApiClient.postComment(
      name: result.name,
      content: result.content,
      page: 'guestbook',
    );
    if (!mounted) return;
    if (err == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_t('已提交，感谢你的分享', 'Submitted. Thank you for sharing.'))),
      );
      _load();
    } else {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(err)));
    }
  }

  Future<void> _reply(Map<String, dynamic> item) async {
    final parentId = int.tryParse('${item['id']}');
    if (parentId == null) return;
    final nameCtrl = TextEditingController();
    final contentCtrl = TextEditingController();
    final result = await showDialog<_ComposeResult>(
      context: context,
      builder: (ctx) => _ComposeDialog(
        nameCtrl: nameCtrl,
        contentCtrl: contentCtrl,
        title: _t('回复留言', 'Reply'),
        nameLabel: _t('昵称', 'Name'),
        contentLabel: _t('回复内容', 'Reply'),
        submitLabel: _t('发送回复', 'Send reply'),
        cancelLabel: _t('取消', 'Cancel'),
      ),
    );
    if (result == null) return;
    if (!mounted) return;
    final err = await ApiClient.postReply(
      parentId: parentId,
      name: result.name,
      content: result.content,
    );
    if (!mounted) return;
    if (err == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_t('回复已发送', 'Reply sent'))),
      );
      _load();
    } else {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(err)));
    }
  }
}

class _ComposeResult {
  final String name;
  final String content;
  const _ComposeResult(this.name, this.content);
}

class _ComposeDialog extends StatefulWidget {
  final TextEditingController nameCtrl;
  final TextEditingController contentCtrl;
  final String title;
  final String nameLabel;
  final String contentLabel;
  final String submitLabel;
  final String cancelLabel;

  const _ComposeDialog({
    required this.nameCtrl,
    required this.contentCtrl,
    required this.title,
    required this.nameLabel,
    required this.contentLabel,
    required this.submitLabel,
    required this.cancelLabel,
  });

  @override
  State<_ComposeDialog> createState() => _ComposeDialogState();
}

class _ComposeDialogState extends State<_ComposeDialog> {
  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.bgRaised,
      title: Text(widget.title,
          style: TextStyle(color: AppColors.cream, fontSize: 17)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: widget.nameCtrl,
            style: TextStyle(color: AppColors.cream),
            decoration: InputDecoration(
              labelText: widget.nameLabel,
              labelStyle: TextStyle(color: AppColors.creamDim),
              enabledBorder: UnderlineInputBorder(
                  borderSide: BorderSide(color: AppColors.lineStrong)),
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: widget.contentCtrl,
            maxLines: 4,
            style: TextStyle(color: AppColors.cream),
            decoration: InputDecoration(
              labelText: widget.contentLabel,
              labelStyle: TextStyle(color: AppColors.creamDim),
              enabledBorder: UnderlineInputBorder(
                  borderSide: BorderSide(color: AppColors.lineStrong)),
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(widget.cancelLabel,
              style: TextStyle(color: AppColors.creamFaint)),
        ),
        TextButton(
          onPressed: () {
            if (widget.nameCtrl.text.trim().isEmpty ||
                widget.contentCtrl.text.trim().isEmpty) {
              return;
            }
            Navigator.of(context).pop(_ComposeResult(
              widget.nameCtrl.text.trim(),
              widget.contentCtrl.text.trim(),
            ));
          },
          child: Text(widget.submitLabel,
              style: TextStyle(color: AppColors.mustard)),
        ),
      ],
    );
  }
}

class _CommentCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final VoidCallback onReply;

  const _CommentCard({required this.item, required this.onReply});

  String _t(String zh, String en) => AppLocale.value == 'en' ? en : zh;

  @override
  Widget build(BuildContext context) {
    final name = (item['name'] ?? '匿名').toString();
    final content = (item['content'] ?? '').toString();
    final created = (item['created_at'] ?? '').toString();
    final rawReplies = item['replies'];
    final replies = rawReplies is List
        ? rawReplies
            .whereType<Map>()
            .map((e) => e.cast<String, dynamic>())
            .toList()
        : <Map<String, dynamic>>[];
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
                backgroundColor: AppColors.mustard.withValues(alpha: .2),
                child: Text(
                  name.characters.first.toUpperCase(),
                  style: TextStyle(
                      fontSize: 12, color: AppColors.mustard),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  name,
                  style: TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.cream,
                  ),
                ),
              ),
              if (created.isNotEmpty)
                Text(
                  created,
                  style: TextStyle(
                      fontSize: 11, color: AppColors.creamFaint),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            content,
            style: TextStyle(
              fontSize: 17,
              height: 1.7,
              color: AppColors.cream,
            ),
          ),
          if (replies.isNotEmpty) ...[
            const SizedBox(height: 12),
            Divider(height: 1, color: AppColors.line),
            const SizedBox(height: 10),
            for (final reply in replies) _ReplyTile(reply: reply),
          ],
          const SizedBox(height: 6),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: onReply,
              icon: Icon(Icons.reply_outlined, size: 16),
              label: Text(
                replies.isEmpty
                    ? _t('回复', 'Reply')
                    : '${_t('回复', 'Reply')} ${replies.length}',
              ),
              style: TextButton.styleFrom(
                foregroundColor: AppColors.mustard,
                padding: const EdgeInsets.symmetric(
                    horizontal: 10, vertical: 4),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                textStyle: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReplyTile extends StatelessWidget {
  final Map<String, dynamic> reply;

  const _ReplyTile({required this.reply});

  @override
  Widget build(BuildContext context) {
    final name = (reply['name'] ?? '匿名').toString();
    final content = (reply['content'] ?? '').toString();
    final created = (reply['created_at'] ?? '').toString();
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      decoration: BoxDecoration(
        color: AppColors.bg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  name,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.mustardSoft,
                  ),
                ),
              ),
              if (created.isNotEmpty)
                Text(
                  created,
                  style: TextStyle(
                      fontSize: 10.5, color: AppColors.creamFaint),
                ),
            ],
          ),
          const SizedBox(height: 5),
          Text(
            content,
            style: TextStyle(
              fontSize: 15,
              height: 1.65,
              color: AppColors.cream,
            ),
          ),
        ],
      ),
    );
  }
}
