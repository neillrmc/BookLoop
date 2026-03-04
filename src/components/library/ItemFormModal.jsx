const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { X, BookOpen, Package, ImagePlus, Loader2 } from "lucide-react";

export default function ItemFormModal({ item, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: "",
    category: "book",
    author: "",
    description: "",
    publication_year: "",
    status: "available",
    tag: "",
  });
  const [tagError, setTagError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (item) {
      setForm({
        title: item.title || "",
        category: item.category || "book",
        author: item.author || "",
        description: item.description || "",
        publication_year: item.publication_year || "",
        status: item.status || "available",
        tag: item.tag || "",
        cover_image_url: item.cover_image_url || "",
      });
    }
  }, [item]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    const { file_url } = await db.integrations.Core.UploadFile({ file });
    setForm(f => ({ ...f, cover_image_url: file_url }));
    setUploadingImage(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setTagError("");
    const me = await db.auth.me();

    if (item) {
      // Edit — check if tag changed and validate uniqueness
      if (form.tag !== item.tag) {
        const existing = await db.entities.Item.filter({ tag: form.tag, is_deleted: false });
        if (existing.length > 0 && existing[0].id !== item.id) {
          setTagError("This tag is already in use by another item.");
          setSaving(false);
          return;
        }
      }
      await db.entities.Item.update(item.id, form);
      await db.entities.ActivityLog.create({
        action: "edit_item", entity_type: "item", entity_id: item.id,
        details: `Updated item "${form.title}" (${form.tag})`,
        performed_by: me.email
      });
    } else {
      // Create — generate unique tag using separate counters
      const settingsList = await db.entities.SystemSettings.list();
      let settings = settingsList[0];
      if (!settings) {
        settings = await db.entities.SystemSettings.create({
          loan_period_days: 14, global_item_counter: 0, book_counter: 0, bin_counter: 0,
          fine_per_day: 0.5, notify_on_borrow: true, notify_on_return: true
        });
      }

      let tag;
      if (form.category === "bin") {
        const counter = (settings.bin_counter || 0) + 1;
        tag = `BN-${String(counter).padStart(5, "0")}`;
        await db.entities.SystemSettings.update(settings.id, { bin_counter: counter });
      } else {
        const counter = (settings.book_counter || settings.global_item_counter || 0) + 1;
        tag = `B-${String(counter).padStart(5, "0")}`;
        await db.entities.SystemSettings.update(settings.id, { book_counter: counter, global_item_counter: counter });
      }

      const newItem = await db.entities.Item.create({ ...form, tag, is_deleted: false });
      await db.entities.ActivityLog.create({
        action: "add_item", entity_type: "item", entity_id: newItem.id,
        details: `Added item "${form.title}" with tag ${tag}`,
        performed_by: me.email
      });
    }

    setSaving(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            {item ? "Edit Item" : "Add New Item"}
          </h2>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Category toggle */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Category</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: "book", icon: BookOpen, label: "Book" },
                { v: "bin", icon: Package, label: "Bin" },
              ].map(({ v, icon: Icon, label }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, category: v }))}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                    form.category === v
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                      : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Title *</label>
            <input
              required
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {form.category === "book" && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Author</label>
              <input
                value={form.author}
                onChange={e => setForm(f => ({ ...f, author: e.target.value }))}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Publication Year</label>
              <input
                type="number"
                value={form.publication_year}
                onChange={e => setForm(f => ({ ...f, publication_year: +e.target.value }))}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {item && (
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Status</label>
                <select
                  value={form.status}
                  onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none"
                >
                  <option value="available">Available</option>
                  <option value="borrowed">Borrowed</option>
                </select>
              </div>
            )}
          </div>

          {/* Cover Image (books only) */}
          {form.category === "book" && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Cover Image</label>
              <div className="flex items-center gap-3">
                {form.cover_image_url && (
                  <img src={form.cover_image_url} alt="cover" className="w-14 h-20 object-cover rounded-lg border border-gray-200" />
                )}
                <label className={`flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-xl text-sm text-gray-500 hover:border-indigo-400 hover:text-indigo-500 cursor-pointer transition-colors ${uploadingImage ? "opacity-60 pointer-events-none" : ""}`}>
                  {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
                  {uploadingImage ? "Uploading..." : form.cover_image_url ? "Change Image" : "Upload Image"}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                {form.cover_image_url && (
                  <button type="button" onClick={() => setForm(f => ({ ...f, cover_image_url: "" }))} className="text-xs text-red-400 hover:text-red-600">Remove</button>
                )}
              </div>
            </div>
          )}

          {/* Editable tag (only when editing) */}
          {item && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">
                Serial Tag
                <span className="ml-1 text-gray-400 font-normal">(editable)</span>
              </label>
              <input
                value={form.tag}
                onChange={e => { setForm(f => ({ ...f, tag: e.target.value })); setTagError(""); }}
                placeholder="e.g. B-00001 or BN-00001"
                className={`w-full px-3 py-2.5 border rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${tagError ? "border-red-400" : "border-gray-200"}`}
              />
              {tagError && <p className="text-xs text-red-500 mt-1">{tagError}</p>}
              <p className="text-xs text-gray-400 mt-1">
                Books use <span className="font-mono">B-XXXXX</span> · Bins use <span className="font-mono">BN-XXXXX</span>
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-60">
              {saving ? "Saving..." : item ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}