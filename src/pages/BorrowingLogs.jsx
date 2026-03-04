const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect, useCallback } from "react";

import { Search, BookOpen, Package } from "lucide-react";
import { debounce } from "lodash";

const PAGE_SIZE = 50;

export default function BorrowingLogs() {
  const [records, setRecords] = useState([]);
  const [allRecords, setAllRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [returning, setReturning] = useState(null);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    const all = await db.entities.BorrowRecord.list("-borrow_date", 2000);
    setAllRecords(all);
    applyFilters(all, "", "all", 1);
    setLoading(false);
  };

  const applyFilters = (all, q, st, pg) => {
    const today = new Date().toISOString().split("T")[0];
    // Update overdue
    const data = all.map(r => ({
      ...r,
      status: r.status === "active" && r.due_date < today ? "overdue" : r.status
    }));
    const filtered = data.filter(r => {
      const matchSt = st === "all" || r.status === st;
      const matchQ = !q || r.item_title?.toLowerCase().includes(q.toLowerCase()) ||
        r.user_name?.toLowerCase().includes(q.toLowerCase()) ||
        r.item_tag?.toLowerCase().includes(q.toLowerCase()) ||
        r.user_email?.toLowerCase().includes(q.toLowerCase());
      return matchSt && matchQ;
    });
    setTotal(filtered.length);
    setRecords(filtered.slice((pg - 1) * PAGE_SIZE, pg * PAGE_SIZE));
  };

  const debouncedSearch = useCallback(debounce((q, st, all) => {
    setPage(1);
    applyFilters(all, q, st, 1);
  }, 300), []);

  const handleSearch = (v) => { setSearch(v); debouncedSearch(v, filterStatus, allRecords); };
  const handleStatusFilter = (st) => {
    setFilterStatus(st); setPage(1);
    applyFilters(allRecords, search, st, 1);
  };

  const handleReturn = async (record) => {
    setReturning(record.id);
    const today = new Date().toISOString().split("T")[0];
    await db.entities.BorrowRecord.update(record.id, { status: "returned", return_date: today });
    await db.entities.Item.update(record.item_id, { status: "available" });
    const me = await db.auth.me();
    await db.entities.ActivityLog.create({
      action: "return_item", entity_type: "borrow", entity_id: record.id,
      details: `Admin marked "${record.item_title}" as returned by ${record.user_name}`,
      performed_by: me.email
    });
    setReturning(null);
    loadAll();
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Borrowing Logs</h1>
          <p className="text-sm text-gray-500 mt-1">{total.toLocaleString()} records</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => handleSearch(e.target.value)}
            placeholder="Search by user, item, or tag..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        {["all", "active", "returned", "overdue"].map(s => (
          <button
            key={s}
            onClick={() => handleStatusFilter(s)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium capitalize transition-colors ${filterStatus === s ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50/50 border-b border-gray-50">
                    {["User", "Item", "Tag", "Borrowed", "Due", "Returned", "Status", ""].map(h => (
                      <th key={h} className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-5 py-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.length === 0 && (
                    <tr><td colSpan={8} className="px-6 py-12 text-center text-sm text-gray-400">No records found</td></tr>
                  )}
                  {records.map(r => (
                    <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-gray-800">{r.user_name}</p>
                        <p className="text-xs text-gray-400">{r.user_email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className={`w-6 h-6 rounded flex items-center justify-center ${r.item_category === "book" ? "bg-indigo-50" : "bg-violet-50"}`}>
                            {r.item_category === "book"
                              ? <BookOpen className="w-3 h-3 text-indigo-500" />
                              : <Package className="w-3 h-3 text-violet-500" />}
                          </div>
                          <span className="text-sm text-gray-700">{r.item_title}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5"><span className="font-mono text-xs text-gray-400">{r.item_tag}</span></td>
                      <td className="px-5 py-3.5 text-sm text-gray-600">{r.borrow_date}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600">{r.due_date}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600">{r.return_date || "—"}</td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                          r.status === "active" ? "bg-amber-50 text-amber-600" :
                          r.status === "returned" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                        }`}>{r.status}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        {(r.status === "active" || r.status === "overdue") && (
                          <button
                            onClick={() => handleReturn(r)}
                            disabled={returning === r.id}
                            className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {returning === r.id ? "..." : "Return"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-gray-50">
                <p className="text-xs text-gray-400">Showing {((page-1)*PAGE_SIZE)+1}–{Math.min(page*PAGE_SIZE, total)} of {total}</p>
                <div className="flex gap-1">
                  <button disabled={page === 1} onClick={() => { setPage(p => p-1); applyFilters(allRecords, search, filterStatus, page-1); }} className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Prev</button>
                  <button disabled={page === totalPages} onClick={() => { setPage(p => p+1); applyFilters(allRecords, search, filterStatus, page+1); }} className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}