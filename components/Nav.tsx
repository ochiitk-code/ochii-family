"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BowlIcon, CalendarIcon, CartIcon, HomeIcon, TodoIcon } from "./Icons";

const items: { href: string; label: string; Icon: (p: { size?: number }) => React.ReactElement; also?: string[] }[] = [
  { href: "/", label: "ホーム", Icon: HomeIcon },
  { href: "/calendar", label: "カレンダー", Icon: CalendarIcon },
  { href: "/todo", label: "ToDo", Icon: TodoIcon },
  { href: "/shopping", label: "買い物", Icon: CartIcon },
  { href: "/gohan/gacha", label: "ごはん", Icon: BowlIcon, also: ["/gohan", "/wants"] },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="メインメニュー">
      <div className="nav-inner">
        {items.map(({ href, label, Icon, also }) => {
          const on = href === "/" ? path === "/" : path.startsWith(href) || (also ?? []).some((a) => path.startsWith(a));
          return (
            <Link key={href} href={href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
              <Icon />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
