const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";

import { Settings, Save, Download, Upload } from "lucide-react";

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [settingsId, setSettingsId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    const all = await db.entities.SystemSettings.list();
    if (all.length > 0) {
      setSettings(all[0]);
      setSettingsId(all[0].id);
    } else {
      const defaults = {
        loan_period_days: 14,
        global_item_counter: 0,
        fine_per_day: 0.5,
        admin_email: "",
        notify_on_borrow: true,
        notify_on_return: true
      };
      const created = await db.entities.SystemSettings.create(defaults);
      setSettings(created);
      setSettingsId(created.id);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    await db.entities.SystemSettings.update(settingsId, settings);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleExportCSV = async () => {
    const records = await db.entities.BorrowRecord.list("-borrow_date", 5000);
    const headers = ["ID", "User", "Email", "Item", "Tag", "Category", "Borrow Date", "Due Date", "Return Date", "Status"];
    const rows = records.map(r => [
      r.id, r.user_name, r.user_email, r.item_title, r.item_tag, r.item_category,
      r.borrow_date, r.due_date, r.return_date || "", r.status
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "borrowing-records.csv"; a.click();
  };

  const handleImportItems = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImporting(true);
    setImportMsg("");
    const { file_url } = await db.integrations.Core.UploadFile({ file });
    const result = await db.integrations.Core.ExtractDataFromUploadedFile({
      file_url,
      json_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                category: { type: "string" },
                author: { type: "string" },
                description: { type: "string" },
                publication_year: { type: "number" }
              }
            }
          }
        }
      }
    });
    if (result.status === "success" && result.output?.items) {
      const allSettings = await db.entities.SystemSettings.list();
      let counter = allSettings[0]?.global_item_counter || 0;
      const toCreate = result.output.items.map(item => {
        counter++;
        const prefix = item.category === "bin" ? "BN" : "B";
        const tag = `${prefix}-${String(counter).padStart(5, "0")}`;
        return { ...item, tag, status: "available", is_deleted: false, global_counter: counter };
      });
      await db.entities.Item.bulkCreate(toCreate);
      await db.entities.SystemSettings.update(settingsId, { global_item_counter: counter });
      setImportMsg(`Successfully imported ${toCreate.length} items.`);
    } else {
      setImportMsg("Import failed. Please ensure the file has title and category columns.");
    }
    setImporting(false);
    e.target.value = "";
  };

  if (!settings) return (
    <div className="flex items-center justify-center h-96">
      <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="p-6 lg:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Configure system behaviour</p>
      </div>

      <div className="space-y-6">
        {/* Loan Settings */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-500" /> Loan Configuration
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Loan Period (days)</label>
              <input
                type="number"
                value={settings.loan_period_days || 14}
                onChange={e => setSettings(s => ({ ...s, loan_period_days: +e.target.value }))}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Fine Per Day ($)</label>
              <input
                type="number"
                step="0.1"
                value={settings.fine_per_day || 0}
                onChange={e => setSettings(s => ({ ...s, fine_per_day: +e.target.value }))}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Admin Notification Email</label>
              <input
                type="email"
                value={settings.admin_email || ""}
                onChange={e => setSettings(s => ({ ...s, admin_email: e.target.value }))}
                placeholder="admin@library.com"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {[
              { key: "notify_on_borrow", label: "Notify on borrow" },
              { key: "notify_on_return", label: "Notify on return" },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 cursor-pointer">
                <div
                  onClick={() => setSettings(s => ({ ...s, [key]: !s[key] }))}
                  className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${settings[key] ? "bg-indigo-600" : "bg-gray-200"}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings[key] ? "translate-x-5" : "translate-x-0.5"}`} />
                </div>
                <span className="text-sm text-gray-700">{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Announcement Bar */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-1">Announcement Bar</h2>
          <p className="text-xs text-gray-400 mb-4">This text scrolls across the top of the dashboard for all users.</p>
          <textarea
            rows={2}
            value={settings.announcement || ""}
            onChange={e => setSettings(s => ({ ...s, announcement: e.target.value }))}
            placeholder="e.g. Library will be closed on Dec 25 · New books just arrived!"
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
          />
          <p className="text-xs text-gray-400 mt-1">Leave blank to hide the announcement bar.</p>
        </div>

        {/* Data Tools */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Data Tools</h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors">
              <Download className="w-4 h-4" /> Export Borrow Records (CSV)
            </button>
            <label className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer">
              <Upload className="w-4 h-4" />
              {importing ? "Importing..." : "Import Items (CSV)"}
              <input type="file" accept=".csv,.xlsx" className="hidden" onChange={handleImportItems} disabled={importing} />
            </label>
          </div>
          {importMsg && <p className={`text-xs mt-2 ${importMsg.includes("failed") ? "text-red-500" : "text-emerald-600"}`}>{importMsg}</p>}
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 w-full justify-center bg-indigo-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
        >
          <Save className="w-4 h-4" />
          {saved ? "Saved!" : saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </div>
  );
}