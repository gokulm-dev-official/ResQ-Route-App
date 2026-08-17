import 'package:audioplayers/audioplayers.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:vibration/vibration.dart';

class AlertAudioService {
  static final AlertAudioService _instance = AlertAudioService._internal();
  factory AlertAudioService() => _instance;
  AlertAudioService._internal();

  final AudioPlayer _audioPlayer = AudioPlayer();
  final FlutterLocalNotificationsPlugin _notificationsPlugin = FlutterLocalNotificationsPlugin();

  bool _isPlaying = false;
  bool _isSilenced = false;
  bool _isInitialized = false;

  bool get isPlaying => _isPlaying;
  bool get isSilenced => _isSilenced;

  Future<void> initialize() async {
    if (_isInitialized) return;

    // Android Notification Settings
    const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosSettings = DarwinInitializationSettings();
    const initSettings = InitializationSettings(android: androidSettings, iOS: iosSettings);

    await _notificationsPlugin.initialize(initSettings);

    // Audio player release mode for looping
    await _audioPlayer.setReleaseMode(ReleaseMode.loop);

    _isInitialized = true;
  }

  /// Start playing siren sound + vibration + high priority notification
  Future<void> startSirenAlert({
    required String ambulanceNumber,
    required double distanceKm,
    required bool isForeground,
  }) async {
    _isSilenced = false;

    if (!_isPlaying) {
      _isPlaying = true;
      try {
        await _audioPlayer.setSource(AssetSource('sounds/siren.wav'));
        await _audioPlayer.resume();
      } catch (e) {
        // Fallback audio source handling
      }

      // Pattern vibration (500ms vibrate, 300ms pause loop)
      bool? hasVibrator = await Vibration.hasVibrator();
      if (hasVibrator == true) {
        Vibration.vibrate(
          pattern: [500, 300, 500, 300, 500, 300],
          repeat: 0,
        );
      }
    }

    // High priority notification for heads-up / background alert
    await _showDangerNotification(ambulanceNumber, distanceKm);
  }

  /// Manually silence sound & vibration for current alert instance
  Future<void> silenceSiren() async {
    _isSilenced = true;
    _isPlaying = false;

    try {
      await _audioPlayer.stop();
    } catch (_) {}

    try {
      Vibration.cancel();
    } catch (_) {}
  }

  /// Stop siren completely (alert cleared or journey stopped)
  Future<void> stopSirenAlert() async {
    _isPlaying = false;
    _isSilenced = false;

    try {
      await _audioPlayer.stop();
    } catch (_) {}

    try {
      Vibration.cancel();
    } catch (_) {}

    await _notificationsPlugin.cancel(101);
  }

  Future<void> _showDangerNotification(String ambulanceNumber, double distanceKm) async {
    const androidDetails = AndroidNotificationDetails(
      'resqroute_danger_channel',
      'Danger Alerts',
      channelDescription: 'High priority real-time ambulance danger alerts',
      importance: Importance.max,
      priority: Priority.high,
      fullScreenIntent: true,
      category: AndroidNotificationCategory.alarm,
      ticker: 'EMERGENCY AMBULANCE APPROACHING',
      playSound: true,
      enableVibration: true,
    );

    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentSound: true,
      presentBadge: true,
      interruptionLevel: InterruptionLevel.critical,
    );

    const notificationDetails = NotificationDetails(android: androidDetails, iOS: iosDetails);

    await _notificationsPlugin.show(
      101,
      '🚨 EMERGENCY AMBULANCE APPROACHING',
      'Ambulance $ambulanceNumber is approaching (${distanceKm.toStringAsFixed(1)} km away). Yield lane immediately!',
      notificationDetails,
    );
  }
}
