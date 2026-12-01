import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// 历史记录只保存在本机（SharedPreferences），不上传、不跨设备同步。
class HistoryStore {
  HistoryStore._();
  static final HistoryStore instance = HistoryStore._();

  static const _key = 'jiamo.history.v1';
  static const _max = 500; // 本机最多保留条数，超出丢最旧的

  List<ChatRecord> _records = [];
  bool _loaded = false;

  List<ChatRecord> get records => List.unmodifiable(_records);
  int get count => _records.length;

  Future<void> ensureLoaded() async {
    if (_loaded) return;
    final sp = await SharedPreferences.getInstance();
    _records = ChatRecord.decodeList(sp.getString(_key));
    _loaded = true;
  }

  Future<void> _persist() async {
    final sp = await SharedPreferences.getInstance();
    if (_records.length > _max) {
      _records = _records.sublist(0, _max);
    }
    await sp.setString(_key, ChatRecord.encodeList(_records));
  }

  Future<void> add(ChatRecord r) async {
    await ensureLoaded();
    _records.insert(0, r);
    await _persist();
  }

  Future<void> remove(String id) async {
    await ensureLoaded();
    _records.removeWhere((e) => e.id == id);
    await _persist();
  }

  Future<void> clear() async {
    await ensureLoaded();
    _records = [];
    await _persist();
  }

  List<ChatDay> get days => groupByDay(_records);
}
