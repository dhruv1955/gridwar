// Global WebSocket service - completely outside React
class WebSocketService {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.messageHandlers = new Set();
    this.connectionHandlers = new Set();
    this.statusHandlers = new Set();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1200;
    this.url = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';
    this.connectionState = 'idle';
  }

  connect() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      console.log('Connecting to WebSocket...');
      this.connectionState = this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting';
      this.notifyStatusHandlers();
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.connectionState = 'online';
        this.notifyConnectionHandlers(true);
        this.notifyStatusHandlers();
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.messageHandlers.forEach(handler => handler(message));
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket disconnected');
        this.isConnected = false;
        this.connectionState = 'offline';
        this.notifyConnectionHandlers(false);
        this.notifyStatusHandlers();
        
        // Attempt reconnection
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          console.log(`Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
          this.connectionState = 'reconnecting';
          this.notifyStatusHandlers();
          setTimeout(() => this.connect(), this.reconnectDelay);
        }
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.isConnected = false;
        this.connectionState = 'offline';
        this.notifyConnectionHandlers(false);
        this.notifyStatusHandlers();
      };

    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      this.isConnected = false;
      this.connectionState = 'offline';
      this.notifyConnectionHandlers(false);
      this.notifyStatusHandlers();
    }
  }

  disconnect() {
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnection
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  send(type, payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    } else {
      console.warn('WebSocket not connected, cannot send message');
    }
  }

  onMessage(handler) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onConnection(handler) {
    this.connectionHandlers.add(handler);
    handler(this.isConnected); // Immediately call with current state
    return () => this.connectionHandlers.delete(handler);
  }

  onStatus(handler) {
    this.statusHandlers.add(handler);
    handler({
      state: this.connectionState,
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts
    });
    return () => this.statusHandlers.delete(handler);
  }

  notifyConnectionHandlers(connected) {
    this.connectionHandlers.forEach(handler => handler(connected));
  }

  notifyStatusHandlers() {
    const status = {
      state: this.connectionState,
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts
    };
    this.statusHandlers.forEach(handler => handler(status));
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();
