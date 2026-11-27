import type { Member } from "@/lib/types";

export default function Avatar({ m, lg }: { m: Member; lg?: boolean }) {
  return (
    <span className={lg ? "avatar lg" : "avatar"} style={{ background: m.color_bg, color: m.color_fg }} title={m.name}>
      {m.short_name}
    </span>
  );
}
