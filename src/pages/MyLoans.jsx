const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { BookOpen, Package, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { differenceInDays, parseISO } from "date-fns";

export default function MyLoans() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [returning, setReturning] = useState(null);

  useEffect(() => {
    db.auth.me().then(u => {
      setUser(u);
      loadLoans(u.id);
    });
  }, []);

  const loadLoans = async (userId) => {
    setLoading(true);
    const all = await db.entities.BorrowRecord.filter({ user_id: userId }, "-borrow_date", 200);
    setRecords(all);
    setLoading(false);
  };

  const handleReturn = async (record) => {
    setReturning(record.id);
    const today = new Date().toISOString().split("T")[0];
    await db.entities.BorrowRecord.update(record.id, {
      status: "returned",
      return_date: today
    });
    await db.entities.Item.update(record.item_id, { status: "available" });

    // Notify admin
    const settings = await db.entities.SystemSettings.list();
    const s = settings[0];
    if (s?.notify_on_return) {
      await db.entities.Notification.create({
        recipient_email: s.admin_email || "",
        type: "return",
        message: `${record.user_name} returned "${record.item_title}" (${record.item_tag})`,
        item_tag: record.item_tag,
        user_name: record.user_name,
        is_read: false
      });
    }

    await db.entities.ActivityLog.create({
      action: "return_item", entity_type: "borrow", entity_id: record.id,
      details: `${record.user_name} returned "${record.item_title}"`,
      performed_by: user?.email || ""
    });

    setReturning(null);
    loadLoans(user.id);
  };

  const active = records.filter(r => r.status === "active" || r.status === "overdue");
  const history = records.filter(r => r.status === "returned");

  const getDaysLeft = (due) => {
    const today = new Date().toISOString().split("T")[0];
    if (due <= today) return "overdue";
    return differenceInDays(parseISO(due), parseISO(today));
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">My Loans</h1>
        <p className="text-sm text-gray-500 mt-1">Your current loans and borrowing history</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active */}
          <div>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Current Loans ({active.length})
            </h2>
            {active.length === 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-sm text-gray-400">
                No active loans
              </div>
            )}
            <div className="space-y-3">
              {active.map(r => {
                const daysLeft = getDaysLeft(r.due_date);
                const isOverdue = daysLeft === "overdue";
                return (
                  <div key={r.id} className={`bg-white rounded-2xl border shadow-sm p-5 flex items-center gap-4 ${isOverdue ? "border-red-100" : "border-gray-100"}`}>
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${r.item_category === "book" ? "bg-indigo-50" : "bg-violet-50"}`}>
                      {r.item_category === "book"
                        ? <BookOpen className="w-5 h-5 text-indigo-500" />
                        : <Package className="w-5 h-5 text-violet-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{r.item_title}</p>
                      <p className="text-xs text-gray-400 mt-0.5 font-mono">{r.item_tag}</p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-xs text-gray-500">Borrowed {r.borrow_date}</span>
                        <span className={`flex items-center gap-1 text-xs font-medium ${isOverdue ? "text-red-500" : daysLeft <= 3 ? "text-amber-500" : "text-emerald-600"}`}>
                          {isOverdue
                            ? <><AlertCircle className="w-3 h-3" /> Overdue</>
                            : <><Clock className="w-3 h-3" /> {daysLeft}d left</>}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleReturn(r)}
                      disabled={returning === r.id}
                      className="text-xs bg-emerald-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-emerald-700 transition-colors disabled:opacity-60"
                    >
                      {returning === r.id ? "Returning..." : "Return"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* History */}
          {history.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                History ({history.length})
              </h2>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
                {history.map(r => (
                  <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium truncate">{r.item_title}</p>
                      <p className="text-xs text-gray-400">{r.borrow_date} → {r.return_date}</p>
                    </div>
                    <span className="font-mono text-xs text-gray-400">{r.item_tag}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}