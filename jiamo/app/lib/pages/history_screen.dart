import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../history_store.dart';
import '../models.dart';
import '../theme.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  List<ChatDay> _days = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    await HistoryStore.instance.ensureLoaded();
    if (!mounted) return;
    setState(() {
      _days = HistoryStore.instance.days;
      _loading = false;
    });
  }

  Future<bool> _confirmDeleteOne() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: Jiamo.bgCard,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: Jiamo.line),
        ),
        title: Text('删除这一条？',
            style: TextStyle(fontSize: 16, color: Jiamo.cream)),
        content: Text(
          '只删这一条问答，其它记录不受影响。删除后不能恢复。',
          style: TextStyle(fontSize: 13, color: Jiamo.creamDim, height: 1.7),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('取消', style: TextStyle(color: Jiamo.creamDim)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('删除', style: TextStyle(color: Color(0xFFE08A6A))),
          ),
        ],
      ),
    );
    return ok == true;
  }

  Future<void> _deleteOne(ChatRecord r) async {
    await HistoryStore.instance.remove(r.id);
    await _load();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('已删除'),
        behavior: SnackBarBehavior.floating,
        duration: Duration(milliseconds: 1200),
      ),
    );
  }

  Future<void> _clearAll() async {
    final total = HistoryStore.instance.count;
    if (total == 0) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: Jiamo.bgCard,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: Jiamo.line),
        ),
        title: Text(
          '清空全部记录？',
          style: TextStyle(
            fontFamily: Jiamo.serif,
            fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
            color: Jiamo.cream,
            fontSize: 18,
          ),
        ),
        content: Text(
          '本机的 $total 条问答会全部删除，删除后不能恢复。',
          style: TextStyle(color: Jiamo.creamDim, height: 1.7, fontSize: 13.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('再想想', style: TextStyle(color: Jiamo.creamDim)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('全部删除', style: TextStyle(color: Color(0xFFE08A6A))),
          ),
        ],
      ),
    );
    if (ok != true) return;
    await HistoryStore.instance.clear();
    await _load();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('记录已清空'),
        behavior: SnackBarBehavior.floating,
        duration: Duration(milliseconds: 1400),
      ),
    );
  }

  void _openDetail(ChatRecord r) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _DetailSheet(
        record: r,
        onDelete: () async {
          final ok = await _confirmDeleteOne();
          if (!ok || !mounted) return;
          Navigator.pop(context);
          await _deleteOne(r);
        },
      ),
    ).then((_) => _load());
  }

  @override
  Widget build(BuildContext context) {
    final total = HistoryStore.instance.count;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '问答记录',
              style: TextStyle(
                fontFamily: Jiamo.serif,
                fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
                fontSize: 18,
                letterSpacing: 1.5,
                color: Jiamo.cream,
              ),
            ),
            Text(
              '共 $total 条 · 按日期归档 · 只在这台手机',
              style: TextStyle(fontSize: 11, color: Jiamo.creamFaint),
            ),
          ],
        ),
        actions: [
          if (total > 0)
            TextButton(
              onPressed: _clearAll,
              child: const Text('清空', style: TextStyle(color: Color(0xFFE0A085))),
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: _loading
          ? Center(child: CircularProgressIndicator(color: Jiamo.mustard))
          : _days.isEmpty
              ? _empty()
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
                  itemCount: _days.length,
                  itemBuilder: (context, i) => _daySection(_days[i]),
                ),
    );
  }

  Widget _empty() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(36),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.chat_bubble_outline_rounded, size: 34, color: Jiamo.creamFaint),
            const SizedBox(height: 14),
            Text(
              '还没有记录',
              style: TextStyle(fontSize: 15, color: Jiamo.creamDim),
            ),
            const SizedBox(height: 6),
            Text(
              '回去问芥末一句话，记录就会出现在这里。',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, height: 1.8, color: Jiamo.creamFaint),
            ),
          ],
        ),
      ),
    );
  }

  Widget _daySection(ChatDay day) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 18, 4, 10),
          child: Row(
            children: [
              Container(
                width: 5,
                height: 5,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Jiamo.mustard,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                dayLabel(day.day),
                style: TextStyle(
                  fontSize: 12.5,
                  letterSpacing: 1,
                  fontWeight: FontWeight.w600,
                  color: Jiamo.mustard,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '${day.records.length} 条',
                style: TextStyle(fontSize: 11, color: Jiamo.creamFaint),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Container(height: 1, color: Jiamo.line),
              ),
            ],
          ),
        ),
        for (final r in day.records) _recordTile(r),
      ],
    );
  }

  Widget _recordTile(ChatRecord r) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Dismissible(
        key: ValueKey(r.id),
        direction: DismissDirection.endToStart,
        background: Container(
          alignment: Alignment.centerRight,
          padding: const EdgeInsets.only(right: 18),
          decoration: BoxDecoration(
            color: const Color(0xFF7A3B2E),
            borderRadius: BorderRadius.circular(14),
          ),
          child: const Icon(Icons.delete_outline_rounded, color: Colors.white70),
        ),
        confirmDismiss: (_) async {
          HapticFeedback.mediumImpact();
          return await _confirmDeleteOne();
        },
        onDismissed: (_) => _deleteOne(r),
        child: InkWell(
          onTap: () => _openDetail(r),
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 13),
            decoration: BoxDecoration(
              color: Jiamo.bgCard,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Jiamo.line),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        r.question,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 14.5,
                          height: 1.55,
                          fontWeight: FontWeight.w600,
                          color: Jiamo.cream,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      hhmm(r.at),
                      style: TextStyle(fontSize: 10.5, color: Jiamo.creamFaint),
                    ),
                  ],
                ),
                if (r.answer.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    r.answer.replaceAll('\n', ' '),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12.5, height: 1.65, color: Jiamo.creamDim),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DetailSheet extends StatelessWidget {
  final ChatRecord record;
  final VoidCallback onDelete;
  const _DetailSheet({required this.record, required this.onDelete});

  @override
  Widget build(BuildContext context) {
    final maxH = MediaQuery.of(context).size.height * 0.82;
    return Container(
      constraints: BoxConstraints(maxHeight: maxH),
      decoration: BoxDecoration(
        color: Jiamo.bgCard,
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
        border: Border(top: BorderSide(color: Jiamo.lineStrong)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 38,
              height: 4,
              margin: const EdgeInsets.only(top: 10, bottom: 6),
              decoration: BoxDecoration(
                color: Jiamo.creamFaint.withValues(alpha: .35),
                borderRadius: BorderRadius.circular(4),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 6, 12, 6),
              child: Row(
                children: [
                  Icon(Icons.schedule_rounded, size: 13, color: Jiamo.creamFaint),
                  const SizedBox(width: 6),
                  Text(
                    '${dayLabel(record.at)} ${hhmm(record.at)}',
                    style: TextStyle(fontSize: 12, color: Jiamo.creamFaint),
                  ),
                  const Spacer(),
                  IconButton(
                    tooltip: '删除这条',
                    onPressed: onDelete,
                    icon: const Icon(Icons.delete_outline_rounded,
                        size: 20, color: Color(0xFFE0A085)),
                  ),
                  IconButton(
                    tooltip: '关闭',
                    onPressed: () => Navigator.pop(context),
                    icon: Icon(Icons.close_rounded, size: 20, color: Jiamo.creamDim),
                  ),
                ],
              ),
            ),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 2, 20, 22),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      record.question,
                      style: TextStyle(
                        fontFamily: Jiamo.serif,
                        fontFamilyFallback: const ['Noto Serif CJK SC', 'serif'],
                        fontSize: 19,
                        height: 1.55,
                        fontWeight: FontWeight.w700,
                        color: Jiamo.cream,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Container(height: 1, color: Jiamo.line),
                    const SizedBox(height: 14),
                    SelectableText(
                      record.answer,
                      style: TextStyle(fontSize: 15, height: 1.85, color: Jiamo.creamDim),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
