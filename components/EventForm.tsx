import type { AppEvent, Member } from "@/lib/types";
import SubmitButton from "./SubmitButton";

export default function EventForm({ action, members, ev, defaultDate }: { action: (f: FormData) => Promise<void>; members: Member[]; ev?: AppEvent; defaultDate: string }) {
  return (
    <form action={action} className="card" style={{ gap: 14 }}>
      <div className="field">
        <label className="label" htmlFor="ev-title">タイトル</label>
        <input id="ev-title" name="title" className="input" required maxLength={80} defaultValue={ev?.title} placeholder="例：塾" />
      </div>
      <div className="field">
        <label className="label" htmlFor="ev-date">日付</label>
        <input id="ev-date" name="start_date" type="date" className="input" required defaultValue={ev?.start_date ?? defaultDate} />
      </div>
      <label className="row" style={{ fontSize: 14 }}>
        <input type="checkbox" name="all_day" className="check" defaultChecked={ev?.all_day} /> 終日
      </label>
      <div className="row" style={{ gap: 12 }}>
        <div className="field grow">
          <label className="label" htmlFor="ev-start">開始</label>
          <input id="ev-start" name="start_time" type="time" className="input" defaultValue={ev?.start_time?.slice(0, 5) ?? ""} />
        </div>
        <div className="field grow">
          <label className="label" htmlFor="ev-end">終了</label>
          <input id="ev-end" name="end_time" type="time" className="input" defaultValue={ev?.end_time?.slice(0, 5) ?? ""} />
        </div>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ marginBottom: 6 }}>だれの予定？（全員にチェック＝家族の予定）</legend>
        <div className="chips">
          {members.map((m) => (
            <label key={m.id} className="chip" style={{ cursor: "pointer" }}>
              <input type="checkbox" name="members" value={m.id} defaultChecked={ev?.member_ids.includes(m.id)} />
              <span className="dot" style={{ background: m.color }} />{m.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="label" htmlFor="ev-items">持ち物（朝の通知に載ります）</label>
        <input id="ev-items" name="items" className="input" maxLength={200} defaultValue={ev?.items ?? ""} placeholder="例：習字道具、体操服" />
      </div>
      <div className="field">
        <label className="label" htmlFor="ev-memo">メモ</label>
        <textarea id="ev-memo" name="memo" className="textarea" maxLength={500} defaultValue={ev?.memo ?? ""} />
      </div>
      <div className="row" style={{ gap: 12 }}>
        <div className="field grow">
          <label className="label" htmlFor="ev-rec">繰り返し</label>
          <select id="ev-rec" name="recurrence" className="select" defaultValue={ev?.recurrence ?? "none"}>
            <option value="none">なし</option>
            <option value="daily">毎日</option>
            <option value="weekly">毎週（同じ曜日）</option>
          </select>
        </div>
        <div className="field grow">
          <label className="label" htmlFor="ev-until">繰り返しの終了日</label>
          <input id="ev-until" name="recurrence_until" type="date" className="input" defaultValue={ev?.recurrence_until ?? ""} />
        </div>
      </div>
      <SubmitButton pendingText="保存中…">保存する</SubmitButton>
    </form>
  );
}
