import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/constants/app_config.dart';
import 'core/theme/app_theme.dart';
import 'services/secure_storage_service.dart';
import 'features/splash/splash_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Set system UI overlay style
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );

  // Restore saved custom host if configured
  try {
    final savedHost = await SecureStorageService.getCustomHost();
    if (savedHost != null && savedHost.isNotEmpty) {
      AppConfig.setBaseHost(savedHost);
    }
  } catch (e) {
    // Ignore storage read errors on initial cold boot
  }

  print('====================================================');
  print('RESQROUTE MOBILE APP STARTING');
  print('CONFIGURED API_BASE_URL: ${AppConfig.apiBaseUrl}');
  print('CONFIGURED WS_BASE_URL:  ${AppConfig.wsBaseUrl}');
  print('====================================================');

  runApp(
    const ProviderScope(
      child: ResQRouteApp(),
    ),
  );
}

class ResQRouteApp extends StatelessWidget {
  const ResQRouteApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ResQRoute',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      home: const SplashScreen(),
    );
  }
}
