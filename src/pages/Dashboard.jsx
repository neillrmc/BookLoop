const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect, useCallback, useRef } from "react";

import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  BookOpen, Package, TrendingUp, AlertCircle,
  ArrowRight, BarChart2, Search, Sparkles, X, RefreshCw
} from "lucide-react";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { debounce } from "lodash";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recentBorrows, setRecentBorrows] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [suggestedBooks, setSuggestedBooks] = useState([]);

  // Search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    loadDashboard();

    // Real-time subscriptions for live updates
    const unsubItem = db.entities.Item.subscribe(() => loadDashboard(true));
    const unsubBorrow = db.entities.BorrowRecord.subscribe(() => loadDashboard(true));

    return () => { unsubItem(); unsubBorrow(); };
  }, []);

  async function loadDashboard(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);

    const [items, records, users] = await Promise.all([
      db.entities.Item.filter({ is_deleted: false }),
      db.entities.BorrowRecord.list("-borrow_date", 200),
      db.entities.User.list(),
    ]);

    const totalItems = items.length;
    const books = items.filter(i => i.category === "book").length;
    const bins = items.filter(i => i.category === "bin").length;
    const borrowed = items.filter(i => i.status === "borrowed").length;
    const available = items.filter(i => i.status === "available").length;

    const today = new Date().toISOString().split("T")[0];
    const overdue = records.filter(r => r.status === "active" && r.due_date < today).length;

    setStats({ totalItems, books, bins, borrowed, available, overdue, totalUsers: users.length });
    setRecentBorrows(records.slice(0, 5));

    // Monthly trend
    const monthMap = {};
    records.forEach(r => {
      const m = r.borrow_date?.slice(0, 7);
      if (m) monthMap[m] = (monthMap[m] || 0) + 1;
    });
    const sorted = Object.entries(monthMap).sort().slice(-6).map(([m, count]) => ({
      month: m.replace(/^(\d{4})-0?(\d+)$/, (_, y, mo) => `${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+mo-1]} ${y}`),
      borrows: count
    }));
    setMonthlyData(sorted);

    // Top borrowed items
    const itemCounts = {};
    records.forEach(r => {
      if (r.item_title) itemCounts[r.item_title] = (itemCounts[r.item_title] || 0) + 1;
    });

    // Store all items for search & suggestions
    setAllItems(items);

    // Suggested books: prioritize frequently borrowed, fill rest randomly
    const availableBooks = items.filter(i => i.category === "book" && i.status === "available");
    const borrowedTitles = new Set(Object.keys(itemCounts));
    const popular = availableBooks.filter(b => borrowedTitles.has(b.title)).sort((a, b) => (itemCounts[b.title] || 0) - (itemCounts[a.title] || 0));
    const unpopular = availableBooks.filter(b => !borrowedTitles.has(b.title)).sort(() => Math.random() - 0.5);
    const merged = [...popular, ...unpopular].slice(0, 4);
    setSuggestedBooks(merged);

    setLoading(false);
    setRefreshing(false);
  }

  const debouncedSearch = useCallback(debounce((q, items) => {
    if (!q.trim()) { setSearchResults([]); return; }
    const lower = q.toLowerCase();
    const results = items.filter(i =>
      i.title?.toLowerCase().includes(lower) ||
      i.author?.toLowerCase().includes(lower) ||
      i.tag?.toLowerCase().includes(lower)
    ).slice(0, 8);
    setSearchResults(results);
  }, 250), []);

  const handleSearch = (q) => {
    setSearchQuery(q);
    debouncedSearch(q, allItems);
  };

  const COLORS = ["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981"];

  const pieData = stats ? [
    { name: "Books", value: stats.books },
    { name: "Bins", value: stats.bins },
  ] : [];

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
            <button onClick={() => loadDashboard(true)} title="Refresh" className="p-1 text-gray-400 hover:text-indigo-500 transition-colors">
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-indigo-500" : ""}`} />
            </button>
          </div>
          <p className="text-sm text-gray-500 mt-1">Library overview and analytics</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={searchQuery}
            onChange={e => { handleSearch(e.target.value); setShowSearch(true); }}
            onFocus={() => setShowSearch(true)}
            placeholder="Quick search books, bins, tags..."
            className="w-full pl-10 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
          />
          {searchQuery && (
            <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {showSearch && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden">
              {searchResults.map(item => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 cursor-pointer" onClick={() => setShowSearch(false)}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${item.category === "book" ? "bg-indigo-50" : "bg-violet-50"}`}>
                    {item.category === "book" ? <BookOpen className="w-3.5 h-3.5 text-indigo-500" /> : <Package className="w-3.5 h-3.5 text-violet-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{item.title}</p>
                    <p className="text-xs text-gray-400">{item.author ? `${item.author} · ` : ""}{item.tag}</p>
                  </div>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${item.status === "available" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          {showSearch && searchQuery && searchResults.length === 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-xl z-50 px-4 py-3 text-sm text-gray-400 text-center">
              No items found
            </div>
          )}
        </div>
      </div>

      {/* Click outside to close search */}
      {showSearch && <div className="fixed inset-0 z-40" onClick={() => setShowSearch(false)} />}

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Total Items", value: stats.totalItems, icon: BookOpen, color: "indigo" },
          { label: "Borrowed", value: stats.borrowed, icon: TrendingUp, color: "violet" },
          { label: "Available", value: stats.available, icon: Package, color: "emerald" },
          { label: "Overdue", value: stats.overdue, icon: AlertCircle, color: "rose" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg bg-${color}-50 flex items-center justify-center flex-shrink-0`}>
              <Icon className={`w-4 h-4 text-${color}-600`} />
            </div>
            <div>
              <p className="text-xl font-semibold text-gray-900 leading-tight">{value.toLocaleString()}</p>
              <p className="text-[11px] text-gray-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Suggested Books */}
      {suggestedBooks.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" /> Recommended Reads
            </h2>
            <Link to={createPageUrl("Browse")} className="text-xs text-indigo-600 flex items-center gap-1 hover:underline">
              Browse all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {suggestedBooks.map(book => (
              <div key={book.id} className="group flex flex-col gap-2">
                <div className="aspect-[3/4] bg-gradient-to-br from-indigo-50 to-violet-100 rounded-xl flex items-center justify-center relative overflow-hidden">
                  {book.cover_image_url
                    ? <img src={book.cover_image_url} alt={book.title} className="w-full h-full object-cover" />
                    : <BookOpen className="w-8 h-8 text-indigo-300" />
                  }
                  <div className="absolute top-2 right-2">
                    <span className="text-[10px] bg-white/90 text-emerald-600 font-medium px-1.5 py-0.5 rounded-full">Available</span>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-800 truncate leading-snug">{book.title}</p>
                  {book.author && <p className="text-[11px] text-gray-400 truncate">{book.author}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analytics row — 3 panels in one row */}
      <div className="grid grid-cols-3 gap-3">
        {/* Monthly trend */}
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <h2 className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
            <BarChart2 className="w-3.5 h-3.5 text-indigo-500" /> Monthly Borrowing
          </h2>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={monthlyData} barSize={14} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="month" tick={{ fontSize: 9, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 6, border: "none", fontSize: 11 }} />
              <Bar dataKey="borrows" fill="#6366F1" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <h2 className="text-xs font-semibold text-gray-700 mb-1">Collection Breakdown</h2>
          <ResponsiveContainer width="100%" height={110}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={28} outerRadius={44} dataKey="value" paddingAngle={4}>
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 6, border: "none", fontSize: 11 }} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-1 flex gap-4 justify-center">
            <span className="text-[11px] text-gray-500">Books <span className="font-semibold text-gray-700">{stats.books}</span></span>
            <span className="text-[11px] text-gray-500">Bins <span className="font-semibold text-gray-700">{stats.bins}</span></span>
          </div>
        </div>

        {/* Recent borrows */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-50">
            <h2 className="text-xs font-semibold text-gray-700">Recent Borrows</h2>
            <Link to={createPageUrl("BorrowingLogs")} className="text-[10px] text-indigo-600 flex items-center gap-0.5 hover:underline">
              View all <ArrowRight className="w-2.5 h-2.5" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {recentBorrows.length === 0 && (
              <p className="px-3 py-4 text-[11px] text-gray-400 text-center">No borrow records yet</p>
            )}
            {recentBorrows.slice(0, 4).map(r => (
              <div key={r.id} className="flex items-center gap-2 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium text-gray-800 truncate">{r.item_title}</p>
                  <p className="text-[10px] text-gray-400 truncate">{r.user_name} · {r.borrow_date}</p>
                </div>
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${
                  r.status === "active" ? "bg-amber-50 text-amber-600" :
                  r.status === "returned" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                }`}>{r.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}