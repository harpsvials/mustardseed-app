import 'dart:convert';

/// 一条问答记录：问题、回答、发生时间。只存在本机。
class ChatRecord {
  final String id;
  final String question;
  final String answer;
  final DateTime at;

  const ChatRecord({
    required this.id,
    required this.question,
    required this.answer,
    required this.at,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'q': question,
        'a': answer,
        't': at.millisecondsSinceEpoch,
      };

  static ChatRecord? fromJson(dynamic raw) {
    if (raw is! Map) return null;
    final id = (raw['id'] ?? '').toString();
    final q = (raw['q'] ?? '').toString();
    final a = (raw['a'] ?? '').toString();
    final t = raw['t'];
    if (id.isEmpty || q.isEmpty) return null;
    final ms = t is int ? t : int.tryParse('$t') ?? 0;
    return ChatRecord(
      id: id,
      question: q,
      answer: a,
      at: DateTime.fromMillisecondsSinceEpoch(ms),
    );
  }

  static String encodeList(List<ChatRecord> list) =>
      jsonEncode(list.map((e) => e.toJson()).toList());

  static List<ChatRecord> decodeList(String? raw) {
    if (raw == null || raw.isEmpty) return [];
    try {
      final data = jsonDecode(raw);
      if (data is! List) return [];
      return data
          .map(ChatRecord.fromJson)
          .whereType<ChatRecord>()
          .toList()
        ..sort((a, b) => b.at.compareTo(a.at));
    } catch (_) {
      return [];
    }
  }
}

/// 按天归档：同一天的记录归到一组，组按日期倒序。
class ChatDay {
  final DateTime day;
  final List<ChatRecord> records;
  const ChatDay(this.day, this.records);
}

List<ChatDay> groupByDay(List<ChatRecord> all) {
  final map = <String, List<ChatRecord>>{};
  for (final r in all) {
    final key = '${r.at.year}-${r.at.month}-${r.at.day}';
    map.putIfAbsent(key, () => []).add(r);
  }
  final days = map.entries.map((e) {
    final list = e.value..sort((a, b) => b.at.compareTo(a.at));
    final first = list.first.at;
    return ChatDay(DateTime(first.year, first.month, first.day), list);
  }).toList()
    ..sort((a, b) => b.day.compareTo(a.day));
  return days;
}

/// 日期标签：今天 / 昨天 / 11月28日 / 2025年12月3日
String dayLabel(DateTime day) {
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final d = DateTime(day.year, day.month, day.day);
  final diff = today.difference(d).inDays;
  if (diff == 0) return '今天';
  if (diff == 1) return '昨天';
  if (diff == 2) return '前天';
  if (day.year == now.year) return '${day.month}月${day.day}日';
  return '${day.year}年${day.month}月${day.day}日';
}

String hhmm(DateTime t) {
  final h = t.hour.toString().padLeft(2, '0');
  final m = t.minute.toString().padLeft(2, '0');
  return '$h:$m';
}
