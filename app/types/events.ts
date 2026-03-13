export type AuthEventType = "connected" | "disconnected";

export interface AuthEvent {
    type: AuthEventType;
    userId: string;
    timestamp: number;
}

export type Listener = (event: AuthEvent) => void;

export interface WebhookEvent {
    trigger: string;
    roomId: string | number | null;
    payload: Record<string, unknown>;
    timestamp: number;
}
