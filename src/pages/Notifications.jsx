const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { Bell, BookOpen, RotateCcw, AlertCircle, Check, CheckCheck } from "lucide-react";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const all = await db.entities.Notification.list("-created_date", 200);
    setNotifications(all);
    setLoading(false);
  };

  const markRead = async (id) => {
    await db.entities.Notification.update(id, { is_read: true });
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.is_read);
    await Promise.all(unread.map(n => db.entities.Notification.update(n.id, { is_read: true })));
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const typeIcon = (type) => {
    if (type === "borrow") return <BookOpen className="w-4 h-4 text-indigo-500" />;
    if (type === "return") return <RotateCcw className="w-4 h-4 text-emerald-500" />;
    if (type === "overdue") return <AlertCircle className="w-4 h-4 text-red-500" />;
    return <Bell className="w-4 h-4 text-gray-400" />;
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Notifications</h1>
          <p className="text-sm text-gray-500 mt-1">{unreadCount} unread</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="flex items-center gap-2 text-sm text-indigo-600 hover:underline">
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50 overflow-hidden">
          {notifications.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Bell className="w-10 h-10 mb-3 text-gray-200" />
              <p className="text-sm">No notifications yet</p>
            </div>
          )}
          {notifications.map(n => (
            <div
              key={n.id}
              className={`flex items-start gap-4 px-6 py-4 transition-colors ${!n.is_read ? "bg-indigo-50/40" : ""}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                n.type === "borrow" ? "bg-indigo-50" :
                n.type === "return" ? "bg-emerald-50" :
                n.type === "overdue" ? "bg-red-50" : "bg-gray-50"
              }`}>
                {typeIcon(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${!n.is_read ? "font-medium text-gray-900" : "text-gray-600"}`}>{n.message}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {n.created_date ? new Date(n.created_date).toLocaleString() : ""}
                </p>
              </div>
              {!n.is_read && (
                <button onClick={() => markRead(n.id)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg">
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
              {!n.is_read && <div className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}