"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi, type Item } from "./kit";

/** Pictures people uploaded for their profile. Remove one and they get a ready character. */
export function ProfilePhotos() {
  const { call, send } = useAdminApi();
  const [list, setList] = useState<Item[] | null>(null);
  const load = useCallback(() => {
    call("/api/admin/photos")
      .then((d) => setList(d.photos))
      .catch((e) => {
        setList([]);
        fail(e);
      });
  }, [call]);
  useEffect(load, [load]);
  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <h2 className="text-[1.125rem] font-extrabold">Profile pictures</h2>
        <p className="mt-1 max-w-2xl text-sm text-indigo/65">Pictures people uploaded. They show beside comments. Remove one that isn&apos;t suitable: the person gets a ready character instead.</p>
      </div>
      {list === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : list.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">No uploaded pictures yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((p) => (
            <li key={p.user_id} className="grid justify-items-center gap-2 rounded-[14px] border border-indigo/12 bg-white p-4 text-center">
              <img src={p.photo_url} alt="" className="h-24 w-24 rounded-full object-cover" />
              <span className="w-full truncate text-sm font-semibold">{p.name || p.email}</span>
              <span className="text-xs text-indigo/65">{formatDate(String(p.updated_at))}</span>
              <button
                type="button"
                className="adm-btn adm-btn-danger !min-h-9"
                onClick={async () => {
                  if (!window.confirm("Remove this picture?")) return;
                  try {
                    await send("/api/admin/photos", "POST", { userId: p.user_id });
                    toast("Removed.");
                    setList((l) => (l ? l.filter((x) => x.user_id !== p.user_id) : l));
                  } catch (e) {
                    fail(e);
                  }
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
