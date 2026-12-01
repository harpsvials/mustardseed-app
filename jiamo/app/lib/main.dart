import 'package:flutter/material.dart';

import 'pages/chat_screen.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Jiamo.restore();
  runApp(const JiamoApp());
}

class JiamoApp extends StatelessWidget {
  const JiamoApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<bool>(
      valueListenable: Jiamo.lightMode,
      builder: (context, _, __) => MaterialApp(
        title: '芥末',
        debugShowCheckedModeBanner: false,
        theme: Jiamo.theme(),
        home: const ChatScreen(),
        builder: (context, child) => MediaQuery.withClampedTextScaling(
          minScaleFactor: 0.9,
          maxScaleFactor: 1.3,
          child: child!,
        ),
      ),
    );
  }
}
