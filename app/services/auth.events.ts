import { AuthEventType, AuthEvent, Listener } from "app/types/events";

type AuthEventPublisher = {
  subscribe: (listener: Listener) => () => void;
  publish: (type: AuthEventType, userId: string) => void;
};

const createAuthEventPublisher = (): AuthEventPublisher => {
  const listeners = new Set<Listener>();

  return Object.freeze({
    subscribe(listener: Listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    publish(type: AuthEventType, userId: string): void {
      const event: AuthEvent = { type, userId, timestamp: Date.now() };
      for (const listener of listeners) {
        try {
          listener(event);
        } catch {
        }
      }
    },
  });
};

const authEventPublisher = createAuthEventPublisher();

export const getAuthEventPublisher = (): AuthEventPublisher => authEventPublisher;
