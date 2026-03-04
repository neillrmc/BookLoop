const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect, useCallback } from "react";

import { Search, BookOpen, Package, Clock } from "lucide-react";
import BorrowModal from "@/components/library/BorrowModal";
import { debounce } from "lodash";

const PAGE_SIZE = 30;

export default function Browse() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStatus, setFilterStatus] = useState("available");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [borrowItem, setBorrowItem] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    db.auth.me().then(setUser).catch(() => {});
    loadItems(1, "", "all", "available");
  }, []);

  const loadItems = async (pg, q, cat, st) => {
    setLoading(true);
    const filters = { is_deleted: false };
    if (cat !== "all") filters.category = cat;
    if (st !== "all") filters.status = st;

    const all = await db.entities.Item.filter(filters, "-created_date", 5000);
    const filtered = q
      ? all.filter(i =>
          i.title?.toLowerCase().includes(q.toLowerCase()) ||
          i.author?.toLowerCase().includes(q.toLowerCase()) ||
          i.tag?.toLowerCase().includes(q.toLowerCase()) ||
          i.description?.toLowerCase().includes(q.toLowerCase())
        )
      : all;

    setTotal(filtered.length);
    setItems(filtered.slice((pg - 1) * PAGE_SIZE, pg * PAGE_SIZE));
    setLoading(false);
  };

  const debouncedSearch = useCallback(debounce((q, cat, st) => {
    setPage(1);
    loadItems(1, q, cat, st);
  }, 350), []);

  const handleSearch = (v) => {
    setSearch(v);
    debouncedSearch(v, filterCategory, filterStatus);
  };

  const handleFilter = (cat, st) => {
    setFilterCategory(cat);
    setFilterStatus(st);
    setPage(1);
    loadItems(1, search, cat, st);
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Browse Collection</h1>
        <p className="text-sm text-gray-500 mt-1">Search and borrow from {total.toLocaleString()} items</p>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search by title, author, tag, or description..."
              className="w-full pl-11 pr-4 py-3 bg-gray-50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:bg-white transition-colors"
            />
          </div>
          <select
            value={filterCategory}
            onChange={e => handleFilter(e.target.value, filterStatus)}
            className="px-3 py-3 bg-gray-50 rounded-xl text-sm text-gray-600 focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="book">Books</option>
            <option value="bin">Bins</option>
          </select>
          <select
            value={filterStatus}
            onChange={e => handleFilter(filterCategory, e.target.value)}
            className="px-3 py-3 bg-gray-50 rounded-xl text-sm text-gray-600 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="available">Available</option>
            <option value="borrowed">Borrowed</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.length === 0 && (
              <div className="col-span-full text-center py-16 text-gray-400">
                <Search className="w-10 h-10 mx-auto mb-3 text-gray-200" />
                <p>No items match your search</p>
              </div>
            )}
            {items.map(item => (
              <div key={item.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.category === "book" ? "bg-indigo-50" : "bg-violet-50"}`}>
                    {item.category === "book"
                      ? <BookOpen className="w-5 h-5 text-indigo-500" />
                      : <Package className="w-5 h-5 text-violet-500" />}
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${item.status === "available" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                    {item.status}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 leading-snug">{item.title}</h3>
                  {item.author && <p className="text-xs text-gray-500 mt-0.5">{item.author}</p>}
                  {item.description && <p className="text-xs text-gray-400 mt-1.5 line-clamp-2">{item.description}</p>}
                </div>
                <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-50">
                  <span className="font-mono text-xs text-gray-400">{item.tag}</span>
                  {item.status === "available" ? (
                    <button
                      onClick={() => setBorrowItem(item)}
                      className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                    >
                      Borrow
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Clock className="w-3 h-3" /> Unavailable
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {Math.ceil(total / PAGE_SIZE) > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {Array.from({ length: Math.min(7, Math.ceil(total / PAGE_SIZE)) }, (_, i) => i + 1).map(pg => (
                <button
                  key={pg}
                  onClick={() => { setPage(pg); loadItems(pg, search, filterCategory, filterStatus); }}
                  className={`w-9 h-9 rounded-lg text-sm font-medium ${pg === page ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  {pg}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {borrowItem && (
        <BorrowModal
          item={borrowItem}
          user={user}
          onClose={() => setBorrowItem(null)}
          onBorrowed={() => { setBorrowItem(null); loadItems(page, search, filterCategory, filterStatus); }}
        />
      )}
    </div>
  );
}