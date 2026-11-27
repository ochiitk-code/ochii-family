export type Member = {
  id: number;
  name: string;
  short_name: string;
  role: "admin" | "member";
  color: string;
  color_bg: string;
  color_fg: string;
  sort: number;
  notify_evening: boolean;
};

export type AppEvent = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM:SS
  end_time: string | null;
  all_day: boolean;
  member_ids: number[];
  items: string | null;
  memo: string | null;
  recurrence: "none" | "daily" | "weekly";
  recurrence_until: string | null;
  created_by: number | null;
};

export type GoogleEventRow = {
  id: string;
  source_id: string;
  google_event_id: string;
  ical_uid: string | null;
  title: string;
  all_day: boolean;
  start_at: string | null;
  end_at: string | null;
  start_date: string;
  end_date: string;
  location: string | null;
  items: string | null;
  memo: string | null;
};

/** 画面・通知で使う、1日分に展開した予定 */
export type ScheduleItem = {
  key: string;
  source: "app" | "google";
  refId: string;
  date: string;
  title: string;
  allDay: boolean;
  startTime: string | null; // HH:MM
  endTime: string | null;
  memberIds: number[];
  items: string | null;
  memo: string | null;
  recurring: boolean;
};

export type Todo = {
  id: string;
  title: string;
  assignee_id: number;
  created_by: number;
  due_date: string | null;
  points: number;
  status: "open" | "done";
  completed_at: string | null;
  created_at: string;
};
