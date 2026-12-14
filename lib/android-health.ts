export type ReminderSchedule = { start: string; end: string; intervalMinutes: number };
export type ReminderSchedules = { water: ReminderSchedule; walking: ReminderSchedule };
export type ReminderState = ReminderSchedules & { notificationsEnabled: boolean; exactAlarmsEnabled: boolean };
export type ReminderAction =
  | { action: "status" | "enableNotifications" | "enableExactAlarms" }
  | ({ action: "save" } & ReminderSchedules);

export type WaterDrink = { id: string; timeMs: number; amountMl: number };
export type WaterState = {
  today: string;
  date: string;
  servingMl: number;
  goalMl: number | null;
  totalMl: number;
  drinks: WaterDrink[];
};
export type WaterAction =
  | { action: "waterStatus" }
  | { action: "waterSettings"; servingMl: number; goalMl: number | null }
  | { action: "waterLog" | "waterEdit"; id: string; amountMl: number }
  | { action: "waterDelete"; id: string };

type BridgeReply<T> = { requestId: number; state?: T; error?: string };
type HealthBridge = {
  postMessage: (message: string) => void;
  addEventListener: (type: "message", listener: (event: MessageEvent<string>) => void) => void;
  removeEventListener: (type: "message", listener: (event: MessageEvent<string>) => void) => void;
};

declare global {
  interface Window {
    trackerReminders?: HealthBridge;
  }
}

export const androidHealthResume = "tracker-reminders-resume";
let nextRequestId = 0;

function request<T>(action: object) {
  const native = window.trackerReminders;
  if (!native) return Promise.reject(new Error("Open My Tracker on Android to use this feature."));
  const bridge = native;
  const requestId = ++nextRequestId;
  return new Promise<T>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      bridge.removeEventListener("message", receive);
      reject(new Error("Android did not respond. Try again."));
    }, 5000);

    function receive(event: MessageEvent<string>) {
      const reply: BridgeReply<T> = JSON.parse(event.data);
      if (reply.requestId !== requestId) return;
      window.clearTimeout(timeout);
      bridge.removeEventListener("message", receive);
      if (reply.state !== undefined) resolve(reply.state);
      else reject(new Error(reply.error || "Could not update My Tracker on this phone."));
    }

    bridge.addEventListener("message", receive);
    try {
      bridge.postMessage(JSON.stringify({ ...action, requestId }));
    } catch (error) {
      window.clearTimeout(timeout);
      bridge.removeEventListener("message", receive);
      reject(error);
    }
  });
}

export function requestReminders(action: ReminderAction) {
  return request<ReminderState>(action);
}

export function setWaterAccount(accountId: string | null) {
  if (window.trackerReminders) {
    void request<Record<string, never>>({ action: "waterAccount", accountId }).catch(() => {});
  }
}

export function requestWater(accountId: string, date: string | null, action: WaterAction) {
  return request<WaterState>({ ...action, accountId, date });
}
