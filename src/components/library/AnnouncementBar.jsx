const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useEffect, useState } from "react";

import { Megaphone } from "lucide-react";

export default function AnnouncementBar() {
  const [text, setText] = useState("");

  useEffect(() => {
    db.entities.SystemSettings.list().then(all => {
      if (all[0]?.announcement) setText(all[0].announcement);
    }).catch(() => {});
  }, []);

  if (!text) return null;

  return (
    <div className="bg-indigo-600 text-white overflow-hidden h-9 flex items-center">
      <div className="flex-shrink-0 flex items-center gap-1.5 px-4 bg-indigo-700 h-full z-10">
        <Megaphone className="w-3.5 h-3.5" />
        <span className="text-xs font-semibold uppercase tracking-wide">Notice</span>
      </div>
      <div className="flex-1 overflow-hidden relative">
        <div
          className="whitespace-nowrap text-sm animate-marquee inline-block"
          style={{ animation: "marquee 25s linear infinite" }}
        >
          {text}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{text}
        </div>
      </div>
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee { animation: marquee 25s linear infinite; }
      `}</style>
    </div>
  );
}