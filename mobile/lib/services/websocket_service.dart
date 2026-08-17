import 'dart:async';
import 'dart:convert';
import 'package:stomp_dart_client/stomp.dart';
import 'package:stomp_dart_client/stomp_config.dart';
import 'package:stomp_dart_client/stomp_frame.dart';
import '../core/constants/app_config.dart';
import 'secure_storage_service.dart';

class WebSocketService {
  StompClient? _stompClient;
  bool _isConnected = false;
  final Map<String, Function(Map<String, dynamic> data)> _topicCallbacks = {};
  final Map<String, void Function()> _unsubscribeFnMap = {};

  bool get isConnected => _isConnected;

  void connect({
    required Function() onConnected,
    required Function(String error) onError,
  }) async {
    final token = await SecureStorageService.getToken();

    _stompClient = StompClient(
      config: StompConfig(
        url: AppConfig.wsBaseUrl,
        onConnect: (StompFrame frame) {
          _isConnected = true;
          print('[WebSocketService] Connected to STOMP broker at ${AppConfig.wsBaseUrl}');
          
          // Re-subscribe all active topics on connection/reconnection
          _resubscribeAll();

          onConnected();
        },
        onWebSocketError: (dynamic error) {
          _isConnected = false;
          print('[WebSocketService] WebSocket error: $error');
          onError(error.toString());
        },
        onStompError: (StompFrame frame) {
          _isConnected = false;
          print('[WebSocketService] STOMP error: ${frame.body}');
          onError(frame.body ?? 'STOMP error');
        },
        onDisconnect: (StompFrame frame) {
          _isConnected = false;
          print('[WebSocketService] Disconnected from STOMP broker');
        },
        stompConnectHeaders: token != null ? {'Authorization': 'Bearer $token'} : {},
        webSocketConnectHeaders: token != null ? {'Authorization': 'Bearer $token'} : {},
      ),
    );

    _stompClient?.activate();
  }

  void _resubscribeAll() {
    _topicCallbacks.forEach((topic, callback) {
      _doSubscribe(topic, callback);
    });
  }

  void _doSubscribe(String topic, Function(Map<String, dynamic> data) onMessage) {
    if (_unsubscribeFnMap.containsKey(topic)) {
      _unsubscribeFnMap[topic]!();
    }

    print('[WebSocketService] Subscribing to topic: $topic');
    final unsubscribe = _stompClient?.subscribe(
      destination: topic,
      callback: (StompFrame frame) {
        if (frame.body != null) {
          try {
            final data = jsonDecode(frame.body!) as Map<String, dynamic>;
            print('[WebSocketService] Received message on $topic: $data');
            onMessage(data);
          } catch (e) {
            print('[WebSocketService] Error parsing JSON on $topic: $e');
          }
        }
      },
    );

    if (unsubscribe != null) {
      _unsubscribeFnMap[topic] = unsubscribe;
    }
  }

  void subscribe(String topic, Function(Map<String, dynamic> data) onMessage) {
    _topicCallbacks[topic] = onMessage;
    if (_isConnected) {
      _doSubscribe(topic, onMessage);
    }
  }

  void unsubscribe(String topic) {
    _topicCallbacks.remove(topic);
    if (_unsubscribeFnMap.containsKey(topic)) {
      _unsubscribeFnMap[topic]!();
      _unsubscribeFnMap.remove(topic);
    }
  }

  void disconnect() {
    _unsubscribeFnMap.forEach((_, unsub) => unsub());
    _unsubscribeFnMap.clear();
    _topicCallbacks.clear();
    _stompClient?.deactivate();
    _isConnected = false;
  }
}
