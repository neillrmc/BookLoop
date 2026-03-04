const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect, useCallback } from "react";

import { Plus, Search, Edit2, Trash2, BookOpen, Package, LibraryBig } from "lucide-react";
import ItemFormModal from "@/components/library/ItemFormModal.jsx";
import DeleteConfirmModal from "@/components/library/DeleteConfirmModal.jsx";
import BinBooksModal from "@/components/library/BinBooksModal.jsx";
import { debounce } from "lodash";

const PAGE_SIZE = 50;

export default function Collection() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [binBooksItem, setBinBooksItem] = useState(null);

  const loadItems = useCallback(async (pg = 1, q = search, cat = filterCategory, st = filterStatus) => {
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
  }, []);

  useEffect(() => { loadItems(1, search, filterCategory, filterStatus); }, [filterCategory, filterStatus]);

  const debouncedSearch = useCallback(debounce((q) => {
    setPage(1);
    loadItems(1, q, filterCategory, filterStatus);
  }, 350), [filterCategory, filterStatus]);

  const handleSearch = (v) => { setSearch(v); debouncedSearch(v); };

  const handlePageChange = (pg) => { setPage(pg); loadItems(pg, search, filterCategory, filterStatus); };

  const handleDelete = async (item) => {
    await db.entities.Item.update(item.id, { is_deleted: true });
    await db.entities.ActivityLog.create({
      action: "delete_item", entity_type: "item", entity_id: item.id,
      details: `Deleted item "${item.title}" (${item.tag})`,
      performed_by: (await db.auth.me()).email
    });
    setDeleteItem(null);
    loadItems(page, search, filterCategory, filterStatus);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Collection</h1>
          <p className="text-sm text-gray-500 mt-1">{total.toLocaleString()} items in library</p>
        </div>
        <button
          onClick={() => { setEditItem(null); setShowForm(true); }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => handleSearch(e.target.value)}
            placeholder="Search by title, author, tag..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
          />
        </div>
        <select
          value={filterCategory}
          onChange={e => { setFilterCategory(e.target.value); setPage(1); }}
          className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="all">All Categories</option>
          <option value="book">Books</option>
          <option value="bin">Bins</option>
        </select>
        <select
          value={filterStatus}
          onChange={e => { setFilterStatus(e.target.value); setPage(1); }}
          className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="all">All Status</option>
          <option value="available">Available</option>
          <option value="borrowed">Borrowed</option>
        </select>
      </div>

      {/* Table */}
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
                  <tr className="border-b border-gray-50 bg-gray-50/50">
                    <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">Tag</th>
                    <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">Title</th>
                    <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3 hidden md:table-cell">Category</th>
                    <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3 hidden lg:table-cell">Author</th>
                    <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">Status</th>
                    <th className="px-6 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {items.length === 0 && (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-400">No items found</td></tr>
                  )}
                  {items.map(item => (
                    <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-md">{item.tag}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${item.category === "book" ? "bg-indigo-50" : "bg-violet-50"}`}>
                            {item.category === "book"
                              ? <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                              : <Package className="w-3.5 h-3.5 text-violet-500" />}
                          </div>
                          <span className="text-sm font-medium text-gray-800">{item.title}</span>
                          {item.category === "bin" && (item.bin_book_ids?.length > 0) && (
                            <span className="text-xs bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full font-medium">
                              {item.bin_book_ids.length} book{item.bin_book_ids.length !== 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.category === "book" ? "bg-indigo-50 text-indigo-600" : "bg-violet-50 text-violet-600"}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell text-sm text-gray-500">{item.author || "—"}</td>
                      <td className="px-6 py-4">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${item.status === "available" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 justify-end">
                          {item.category === "bin" && (
                            <button onClick={() => setBinBooksItem(item)} className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors" title="Manage books in bin">
                              <LibraryBig className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button onClick={() => { setEditItem(item); setShowForm(true); }} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setDeleteItem(item)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-gray-50">
                <p className="text-xs text-gray-400">Showing {((page-1)*PAGE_SIZE)+1}–{Math.min(page*PAGE_SIZE, total)} of {total}</p>
                <div className="flex gap-1">
                  <button disabled={page === 1} onClick={() => handlePageChange(page-1)} className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Prev</button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pg = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
                    return (
                      <button key={pg} onClick={() => handlePageChange(pg)} className={`px-3 py-1.5 text-xs border rounded-lg ${pg === page ? "bg-indigo-600 text-white border-indigo-600" : "border-gray-200 hover:bg-gray-50"}`}>
                        {pg}
                      </button>
                    );
                  })}
                  <button disabled={page === totalPages} onClick={() => handlePageChange(page+1)} className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showForm && (
        <ItemFormModal
          item={editItem}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadItems(page, search, filterCategory, filterStatus); }}
        />
      )}

      {deleteItem && (
        <DeleteConfirmModal
          item={deleteItem}
          onClose={() => setDeleteItem(null)}
          onConfirm={() => handleDelete(deleteItem)}
        />
      )}

      {binBooksItem && (
        <BinBooksModal
          bin={binBooksItem}
          onClose={() => setBinBooksItem(null)}
          onSaved={() => { setBinBooksItem(null); loadItems(page, search, filterCategory, filterStatus); }}
        />
      )}
    </div>
  );
}