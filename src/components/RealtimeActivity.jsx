import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Bell, Check, CheckCheck, MessageCircle, Radio, UserRound } from "lucide-react";
import { io } from "socket.io-client";
import {
  getActivities,
  getNotifications,
  markAllNotificationsRead as markAllReadRequest,
  markNotificationRead as markReadRequest,
} from "../lib/api.js";

function mergeActivities(current, incoming) {
  const merged = new Map();
  for (const activity of [...incoming, ...current]) {
    if (!merged.has(activity.id)) merged.set(activity.id, activity);
  }
  return [...merged.values()]
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
    .slice(0, 20);
}

export function useRealtimeActivity(user) {
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const liveIdsRef = useRef(new Set());

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setIsConnected(false);
  }, []);

  useEffect(() => {
    let active = true;
    const liveIds = liveIdsRef.current;
    liveIds.clear();
    if (!user?.id) {
      setActivities([]);
      setNotifications([]);
      setUnreadCount(0);
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    setError("");
    setActivities([]);
    setNotifications([]);
    setUnreadCount(0);
    const loadActivity = (initial = false) => Promise.all([
      getActivities({ limit: 20 }),
      getNotifications({ limit: 20 }),
    ]).then(([activityResult, notificationResult]) => {
      if (!active) return;
      const fetchedNotificationIds = new Set(notificationResult.items.map((item) => item.id));
      const unreadLiveCount = [...liveIds].filter((id) => !fetchedNotificationIds.has(id)).length;
      setActivities((current) => mergeActivities(current, activityResult.items));
      setNotifications((current) => mergeActivities(current, notificationResult.items));
      setUnreadCount(notificationResult.unreadCount + unreadLiveCount);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (initial && active) setIsLoading(false);
    });

    const socket = io({ withCredentials: true });
    socketRef.current = socket;
    let hasConnected = false;
    socket.on("connect", () => {
      if (active) {
        setIsConnected(true);
        setError("");
        if (hasConnected) void loadActivity();
        hasConnected = true;
      }
    });
    socket.on("disconnect", () => {
      if (active) setIsConnected(false);
    });
    socket.on("connect_error", () => {
      if (active) {
        setIsConnected(false);
        setError("Live updates are reconnecting. Notifications will appear here when the connection returns.");
      }
    });
    socket.on("activity:new", (activity) => {
      if (!active) return;
      setActivities((current) => mergeActivities(current, [activity]));
      if (activity.performedBy?.id !== user.id) {
        if (!liveIds.has(activity.id)) {
          liveIds.add(activity.id);
          setNotifications((current) => mergeActivities(current, [activity]));
          setUnreadCount((current) => current + (activity.isRead ? 0 : 1));
        }
      }
    });

    void loadActivity(true);

    return () => {
      active = false;
      socket.off();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [user?.id]);

  const markRead = useCallback(async (activityId) => {
    const response = await markReadRequest(activityId);
    liveIdsRef.current.delete(activityId);
    const wasUnread = notifications.some((activity) => activity.id === activityId && !activity.isRead);
    setNotifications((current) => current.map((activity) => activity.id === activityId ? response.notification : activity));
    if (wasUnread) setUnreadCount((current) => Math.max(0, current - 1));
  }, [notifications]);

  const markAllRead = useCallback(async () => {
    await markAllReadRequest();
    liveIdsRef.current.clear();
    setNotifications((current) => current.map((activity) => ({ ...activity, isRead: true })));
    setUnreadCount(0);
  }, []);

  return {
    activities,
    notifications,
    unreadCount,
    isLoading,
    isConnected,
    error,
    markRead,
    markAllRead,
    disconnect,
  };
}

function formatActivityDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

function ActivityIcon({ type, size = 16 }) {
  const Icon = type?.includes("comment") ? MessageCircle : type?.startsWith("user.") ? UserRound : Activity;
  return <Icon size={size} />;
}

export function ActivityFeed({ activities, isLoading, isConnected }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="activity-feed-heading">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="activity-feed-heading" className="font-display text-lg font-bold text-ink">Activity feed</h2>
          <p className="mt-1 text-sm text-slate-500">Recent updates from your workspace.</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${isConnected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
          <Radio size={13} />{isConnected ? "Live" : "Connecting"}
        </span>
      </div>
      {isLoading ? <p className="py-8 text-center text-sm text-slate-500" role="status">Loading activity…</p> : activities.length ? (
        <ol className="mt-4 divide-y divide-slate-100">
          {activities.slice(0, 8).map((activity) => (
            <li key={activity.id} className="flex gap-3 py-3 first:pt-1">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><ActivityIcon type={activity.type} /></span>
              <div className="min-w-0">
                <p className="text-sm text-slate-700">{activity.message}</p>
                <p className="mt-1 text-xs text-slate-400">{activity.performedBy?.fullName || "Workspace"} · {formatActivityDate(activity.createdAt)}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="py-8 text-center text-sm text-slate-500">Workspace activity will appear here.</p>}
    </section>
  );
}

export function NotificationBell({ notifications, unreadCount, onRead, onReadAll }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  async function markAll() {
    setError("");
    setIsMarkingAll(true);
    try {
      await onReadAll();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsMarkingAll(false);
    }
  }

  async function markOne(activity) {
    if (activity.isRead) return;
    setError("");
    try {
      await onRead(activity.id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="relative grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
      >
        <Bell size={17} />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {isOpen && (
        <section className="absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl" aria-label="Notifications">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div><h2 className="text-sm font-bold text-slate-800">Notifications</h2><p className="text-xs text-slate-500">{unreadCount} unread</p></div>
            {unreadCount > 0 && <button type="button" disabled={isMarkingAll} onClick={() => void markAll()} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 disabled:opacity-50"><CheckCheck size={14} />{isMarkingAll ? "Saving…" : "Mark all read"}</button>}
          </div>
          {error && <p className="px-4 py-2 text-xs text-rose-700" role="alert">{error}</p>}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length ? notifications.slice(0, 10).map((activity) => (
              <button
                type="button"
                key={activity.id}
                onClick={() => void markOne(activity)}
                className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${activity.isRead ? "bg-white" : "bg-brand-50/50"}`}
              >
                <span className="mt-0.5 text-brand-700"><ActivityIcon type={activity.type} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-700">{activity.message}</span>
                  <span className="mt-1 block text-xs text-slate-400">{activity.performedBy?.fullName || "Workspace"} · {formatActivityDate(activity.createdAt)}</span>
                </span>
                {!activity.isRead && <Check size={14} className="mt-1 shrink-0 text-brand-700" aria-label="Unread" />}
              </button>
            )) : <p className="px-4 py-8 text-center text-sm text-slate-500">You’re all caught up.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
