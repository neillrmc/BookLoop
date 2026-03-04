const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { X, BookOpen, Package, Calendar } from "lucide-react";
import { addDays, format } from "date-fns";

export default function BorrowModal({ item, user, onClose, onBorrowed }) {
  const [loanDays, setLoanDays] = useState(14);
  const [borrowing, setBorrowing] = useState(false);

  useEffect(() => {
    db.entities.SystemSettings.list().then(s => {
      if (s[0]?.loan_period_days) setLoanDays(s[0].loan_period_days);
    });
  }, []);

  const handleBorrow = async () => {
    setBorrowing(true);
    const today = new Date();
    const dueDate = addDays(today, loanDays);
    const todayStr = format(today, "yyyy-MM-dd");
    const dueStr = format(dueDate, "yyyy-MM-dd");

    const record = await db.entities.BorrowRecord.create({
      user_id: user.id,
      user_email: user.email,
      user_name: user.full_name,
      item_id: item.id,
      item_tag: item.tag,
      item_title: item.title,
      item_category: item.category,
      borrow_date: todayStr,
      due_date: dueStr,
      status: "active"
    });

    await db.entities.Item.update(item.id, { status: "borrowed" });

    // Notify admin
    const settings = await db.entities.SystemSettings.list();
    const s = settings[0];
    if (s?.notify_on_borrow) {
      await db.entities.Notification.create({
        recipient_email: s.admin_email || "",
        type: "borrow",
        message: `${user.full_name} borrowed "${item.title}" (${item.tag}). Due: ${dueStr}`,
        item_tag: item.tag,
        user_name: user.full_name,
        is_read: false
      });
    }

    await db.entities.ActivityLog.create({
      action: "borrow_item", entity_type: "borrow", entity_id: record.id,
      details: `${user.full_name} borrowed "${item.title}" (${item.tag}). Due: ${dueStr}`,
      performed_by: user.email
    });

    setBorrowing(false);
    onBorrowed();
  };

  const dueDate = format(addDays(new Date(), loanDays), "MMM d, yyyy");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">Confirm Borrow</h2>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl mb-5">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.category === "book" ? "bg-indigo-100" : "bg-violet-100"}`}>
            {item.category === "book"
              ? <BookOpen className="w-5 h-5 text-indigo-600" />
              : <Package className="w-5 h-5 text-violet-600" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">{item.title}</p>
            {item.author && <p className="text-xs text-gray-500">{item.author}</p>}
            <p className="font-mono text-xs text-gray-400 mt-0.5">{item.tag}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm text-gray-600 mb-5 bg-amber-50 px-4 py-3 rounded-xl">
          <Calendar className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <span>Due date: <strong className="text-gray-800">{dueDate}</strong> ({loanDays} days)</span>
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={handleBorrow}
            disabled={borrowing}
            className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
          >
            {borrowing ? "Borrowing..." : "Borrow Now"}
          </button>
        </div>
      </div>
    </div>
  );
}