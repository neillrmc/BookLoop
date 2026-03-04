const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { X, BookOpen, Search, Plus, Trash2 } from "lucide-react";

export default function BinBooksModal({ bin, onClose, onSaved }) {
  const [allBooks, setAllBooks] = useState([]);
  const [selectedIds, setSelectedIds] = useState(bin.bin_book_ids || []);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    db.entities.Item.filter({ category: "book", is_deleted: false }, "title", 5000)
      .then(books => { setAllBooks(books); setLoading(false); });
  }, []);

  const assignedBooks = allBooks.filter(b => selectedIds.includes(b.id));
  const unassignedBooks = allBooks.filter(b =>
    !selectedIds.includes(b.id) &&
    (b.title?.toLowerCase().includes(search.toLowerCase()) ||
     b.tag?.toLowerCase().includes(search.toLowerCase()) ||
     b.author?.toLowerCase().includes(search.toLowerCase()))
  );

  const addBook = (id) => setSelectedIds(prev => [...prev, id]);
  const removeBook = (id) => setSelectedIds(prev => prev.filter(x => x !== id));

  const handleSave = async () => {
    setSaving(true);
    await db.entities.Item.update(bin.id, { bin_book_ids: selectedIds });
    const me = await db.auth.me();
    await db.entities.ActivityLog.create({
      action: "update_bin_books", entity_type: "item", entity_id: bin.id,
      details: `Updated books in bin "${bin.title}" (${bin.tag}) — ${selectedIds.length} book(s)`,
      performed_by: me.email
    });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Manage Books in Bin</h2>
            <p className="text-xs text-gray-400 mt-0.5 font-mono">{bin.tag} — {bin.title}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Assigned books */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Books in this bin ({assignedBooks.length})
            </p>
            {assignedBooks.length === 0 ? (
              <p className="text-sm text-gray-400 italic">No books assigned yet.</p>
            ) : (
              <div className="space-y-1.5">
                {assignedBooks.map(book => (
                  <div key={book.id} className="flex items-center gap-3 px-3 py-2 bg-indigo-50 rounded-xl border border-indigo-100">
                    <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{book.title}</p>
                      <p className="text-xs text-gray-400">{book.tag}{book.author ? ` · ${book.author}` : ""}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${book.status === "available" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                      {book.status}
                    </span>
                    <button onClick={() => removeBook(book.id)} className="p-1 text-gray-300 hover:text-red-500 rounded-lg transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add books */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Add Books</p>
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by title, tag, author..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {loading ? (
              <div className="flex justify-center py-4">
                <div className="animate-spin w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full" />
              </div>
            ) : unassignedBooks.length === 0 ? (
              <p className="text-sm text-gray-400 italic">{search ? "No matching books found." : "All books are already assigned."}</p>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {unassignedBooks.map(book => (
                  <div key={book.id} className="flex items-center gap-3 px-3 py-2 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors">
                    <BookOpen className="w-4 h-4 text-gray-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-700 truncate">{book.title}</p>
                      <p className="text-xs text-gray-400">{book.tag}{book.author ? ` · ${book.author}` : ""}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${book.status === "available" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                      {book.status}
                    </span>
                    <button onClick={() => addBook(book.id)} className="p-1 text-gray-300 hover:text-indigo-600 rounded-lg transition-colors">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-100">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-60">
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}