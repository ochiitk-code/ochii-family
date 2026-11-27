"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { isValidDate } from "@/lib/time";

function parse(form: FormData) {
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const date = String(form.get("start_date") ?? "");
  if (!title || !isValidDate(date)) throw new Error("タイトルと日付を入力してください");
  const allDay = form.get("all_day") === "on";
  const t = (v: FormDataEntryValue | null) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
  const rec = String(form.get("recurrence") ?? "none");
  const until = String(form.get("recurrence_until") ?? "");
  return {
    title,
    start_date: date,
    all_day: allDay,
    start_time: allDay ? null : t(form.get("start_time")),
    end_time: allDay ? null : t(form.get("end_time")),
    member_ids: form.getAll("members").map(Number).filter((n) => n >= 1 && n <= 5),
    items: String(form.get("items") ?? "").trim().slice(0, 200) || null,
    memo: String(form.get("memo") ?? "").trim().slice(0, 500) || null,
    recurrence: ["none", "daily", "weekly"].includes(rec) ? rec : "none",
    recurrence_until: rec !== "none" && isValidDate(until) ? until : null,
  };
}

export async function saveEvent(id: string | null, form: FormData) {
  const me = await requireMember();
  const data = parse(form);
  if (id) must(await db().from("events").update({ ...data, updated_at: new Date().toISOString() }).eq("id", id));
  else must(await db().from("events").insert({ ...data, created_by: me.id }));
  revalidatePath("/calendar");
  revalidatePath("/");
  redirect(`/calendar?date=${data.start_date}`);
}

export async function deleteEvent(id: string) {
  await requireMember();
  must(await db().from("events").delete().eq("id", id));
  revalidatePath("/calendar");
  revalidatePath("/");
  redirect("/calendar");
}

export async function saveGoogleNote(id: string, form: FormData) {
  await requireMember();
  must(
    await db()
      .from("google_events")
      .update({
        items: String(form.get("items") ?? "").trim().slice(0, 200) || null,
        memo: String(form.get("memo") ?? "").trim().slice(0, 500) || null,
      })
      .eq("id", id),
  );
  revalidatePath("/calendar");
  revalidatePath("/");
  redirect("/calendar");
}
