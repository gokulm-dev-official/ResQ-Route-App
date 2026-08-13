import { useEffect, useRef, useState, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client/dist/sockjs';

/**
 * useWebSocket — custom hook for STOMP over WebSocket communication.
 *
 * Handles connection, reconnection, and subscription management.
 *
 * @param {Object} options
 * @param {string} options.url - WebSocket endpoint URL (default: '/ws')
 * @param {boolean} options.autoConnect - Connect on mount (default: true)
 *
 * Returns:
 *   connected: boolean
 *   subscribe: (destination, callback) => unsubscribe function
 *   publish: (destination, body) => void
 *   client: STOMP client ref
 */
export default function useWebSocket(options = {}) {
  const { url = '/ws', autoConnect = true } = options;
  const [connected, setConnected] = useState(false);
  const clientRef = useRef(null);
  const subscriptionsRef = useRef([]);

  useEffect(() => {
    if (!autoConnect) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(url),
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setConnected(true);
        // Resubscribe any pending subscriptions
        subscriptionsRef.current.forEach(({ destination, callback }) => {
          client.subscribe(destination, (message) => {
            try {
              const data = JSON.parse(message.body);
              callback(data);
            } catch {
              callback(message.body);
            }
          });
        });
      },
      onDisconnect: () => {
        setConnected(false);
      },
      onStompError: (frame) => {
        console.error('STOMP error:', frame.headers?.message);
        setConnected(false);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      subscriptionsRef.current = [];
      if (client.active) {
        client.deactivate();
      }
    };
  }, [url, autoConnect]);

  /**
   * Subscribe to a STOMP destination.
   * Returns an unsubscribe function.
   */
  const subscribe = useCallback((destination, callback) => {
    // Store for reconnection
    subscriptionsRef.current.push({ destination, callback });

    const client = clientRef.current;
    let stompSub = null;

    if (client?.connected) {
      stompSub = client.subscribe(destination, (message) => {
        try {
          const data = JSON.parse(message.body);
          callback(data);
        } catch {
          callback(message.body);
        }
      });
    }

    // Return unsubscribe function
    return () => {
      subscriptionsRef.current = subscriptionsRef.current.filter(
        (s) => s.destination !== destination || s.callback !== callback,
      );
      if (stompSub) {
        stompSub.unsubscribe();
      }
    };
  }, []);

  /**
   * Publish a message to a STOMP destination.
   */
  const publish = useCallback((destination, body) => {
    const client = clientRef.current;
    if (client?.connected) {
      client.publish({
        destination,
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
    }
  }, []);

  return {
    connected,
    subscribe,
    publish,
    client: clientRef,
  };
}
