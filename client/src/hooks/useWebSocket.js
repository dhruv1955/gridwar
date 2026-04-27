import { useState, useEffect, useRef } from 'react';
import { websocketService } from '../services/websocketService.js';

export function useWebSocket(onMessage) {
  const [connected, setConnected] = useState(false);
  const onMessageRef = useRef(onMessage);

  // Update ref when onMessage changes
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    // Set up connection handler
    const unsubscribeConnection = websocketService.onConnection((isConnected) => {
      setConnected(isConnected);
    });

    // Set up message handler with stable function
    const unsubscribeMessage = websocketService.onMessage((message) => {
      if (onMessageRef.current) {
        onMessageRef.current(message);
      }
    });

    // Connect if not already connected
    if (!websocketService.isConnected) {
      websocketService.connect();
    }

    return () => {
      unsubscribeConnection();
      unsubscribeMessage();
    };
  }, []); // Empty dependency array - only run once

  return {
    send: websocketService.send.bind(websocketService),
    connected,
    disconnect: websocketService.disconnect.bind(websocketService)
  };
}
