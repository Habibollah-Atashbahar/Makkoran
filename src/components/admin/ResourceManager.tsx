"use client";

import { useState } from "react";
import LocationPicker from "@/components/map/LocationPicker";
import { ImageField, Modal, Notice, Spinner, useLoad } from "@/components/panel/ui";
import { useApp, useErrorText } from "@/components/providers";
import { api } from "@/lib/client-api";
import { cls } from "@/lib/format";

export type FieldType = "text" | "textarea" | "number" | "checkbox" | "select" | "image" | "latlng" | "color";

export interface FieldDef {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  options?: { value: string | number | null; label: string }[];
  dir?: "ltr" | "rtl";
  full?: boolean;
  defaultValue?: unknown;
  help?: string;
}

export interface ColumnDef {
  label: string;
  render: (row: Row) => React.ReactNode;
}

type Row = Record<string, unknown> & { id: number };

/**
 * Generic CRUD screen for simple admin resources (cities, categories, culture, plans ...).
 * Adding a new city/category needs no code - only this UI.
 */
export default function ResourceManager({ endpoint, fields, columns, title }: { endpoint: string; fields: FieldDef[]; columns: ColumnDef[]; title: string }) {
  const { t } = useApp();
  const errText = useErrorText();
  const { data, loading, reload } = useLoad<{ items: Row[] }>(endpoint);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const open = (row: Row | "new") => {
    setErr("");
    if (row === "new") {
      const init: Record<string, unknown> = {};
      for (const f of fields) init[f.name] = f.defaultValue ?? (f.type === "checkbox" ? false : f.type === "number" ? 0 : f.type === "latlng" ? null : "");
      setForm(init);
    } else {
      setForm({ ...row });
    }
    setEditing(row);
  };

  const payload = () => {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.type === "latlng") {
        out.lat = form.lat;
        out.lng = form.lng;
        continue;
      }
      let v = form[f.name];
      if (f.type === "number") v = v === "" || v === null || v === undefined ? null : Number(v);
      if (f.type === "select" && typeof f.options?.[0]?.value === "number" && v !== null && v !== "") v = Number(v);
      if (f.type === "select" && v === "") v = null;
      out[f.name] = v;
    }
    return out;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      if (editing === "new") await api(endpoint, "POST", payload());
      else if (editing) await api(`${endpoint}/${editing.id}`, "PUT", payload());
      setEditing(null);
      reload();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: Row) => {
    if (!confirm(t.common.confirmDelete)) return;
    try {
      await api(`${endpoint}/${row.id}`, "DELETE");
      reload();
    } catch (e2) {
      alert(errText(e2));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-sea-900">{title}</h2>
        <button className="btn-primary btn-sm" onClick={() => open("new")}>
          + {t.admin.new}
        </button>
      </div>
      {loading && !data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-sand-100 text-start text-xs text-ink/60">
              <tr>
                {columns.map((c) => (
                  <th key={c.label} className="px-4 py-3 text-start font-semibold">
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-start font-semibold">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((row) => (
                <tr key={row.id} className="border-t border-sand-200 hover:bg-sand-50">
                  {columns.map((c) => (
                    <td key={c.label} className="px-4 py-3 align-middle">
                      {c.render(row)}
                    </td>
                  ))}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button className="btn-ghost btn-sm" onClick={() => open(row)}>
                      {t.common.edit}
                    </button>
                    <button className="btn-ghost btn-sm text-mars-600" onClick={() => remove(row)}>
                      {t.common.delete}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.items.length === 0 && <p className="p-6 text-center text-ink/50">{t.common.noResults}</p>}
        </div>
      )}

      {editing && (
        <Modal title={editing === "new" ? t.admin.new : t.common.edit} onClose={() => setEditing(null)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className={cls((f.full || f.type === "textarea" || f.type === "latlng" || f.type === "image") && "sm:col-span-2")}>
                {f.type !== "checkbox" && (
                  <label className="label">
                    {f.label} {f.required && <span className="text-mars-500">*</span>}
                  </label>
                )}
                <FieldInput f={f} form={form} setForm={setForm} />
                {f.help && <p className="mt-1 text-xs text-ink/50">{f.help}</p>}
              </div>
            ))}
            {err && (
              <div className="sm:col-span-2">
                <Notice kind="error">{err}</Notice>
              </div>
            )}
            <div className="flex gap-2 sm:col-span-2">
              <button className="btn-primary" disabled={busy}>
                {t.common.save}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                {t.common.cancel}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function FieldInput({ f, form, setForm }: { f: FieldDef; form: Record<string, unknown>; setForm: (v: Record<string, unknown>) => void }) {
  const v = form[f.name];
  const set = (val: unknown) => setForm({ ...form, [f.name]: val });
  switch (f.type) {
    case "textarea":
      return <textarea className="field min-h-28" dir={f.dir} value={(v as string) ?? ""} onChange={(e) => set(e.target.value)} required={f.required} />;
    case "number":
      return <input className="field" dir="ltr" type="number" step="any" value={(v as number | string) ?? ""} onChange={(e) => set(e.target.value)} required={f.required} />;
    case "checkbox":
      return (
        <label className="flex items-center gap-2 pt-6 text-sm font-medium">
          <input type="checkbox" checked={Boolean(v)} onChange={(e) => set(e.target.checked)} /> {f.label}
        </label>
      );
    case "select":
      return (
        <select className="field" value={v === null || v === undefined ? "" : String(v)} onChange={(e) => set(e.target.value)} required={f.required}>
          {f.options?.map((o) => (
            <option key={String(o.value)} value={o.value === null ? "" : String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "image":
      return <ImageField value={v as string} onChange={(u) => set(u)} />;
    case "color":
      return (
        <div className="flex items-center gap-2">
          <input type="color" value={(v as string) || "#2c7a96"} onChange={(e) => set(e.target.value)} className="h-10 w-14 rounded-lg border border-sand-300" />
          <input className="field" dir="ltr" value={(v as string) ?? ""} onChange={(e) => set(e.target.value)} />
        </div>
      );
    case "latlng":
      return (
        <LocationPicker
          lat={typeof form.lat === "number" ? form.lat : null}
          lng={typeof form.lng === "number" ? form.lng : null}
          onChange={(lat, lng) => setForm({ ...form, lat, lng })}
          className="h-64"
        />
      );
    default:
      return <input className="field" dir={f.dir} value={(v as string) ?? ""} onChange={(e) => set(e.target.value)} required={f.required} />;
  }
}
