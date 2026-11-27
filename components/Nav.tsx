"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarIcon, CartIcon, HeartIcon, HomeIcon, TodoIcon } from "./Icons";

const items = [
  { href: "/", label: "ホーム", Icon: HomeIcon },
  { href: "/calendar", label: "カレンダー", Icon: CalendarIcon },
  { href: "/todo", label: "ToDo", Icon: TodoIcon },
  { href: "/shopping", label: "買い物", Icon: CartIcon },
  { href: "/wants", label: "食べたい", Icon: HeartIcon },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="メインメニュー">
      <div className="nav-inner">
        {items.map(({ href, label, Icon }) => {
          const on = href === "/" ? path === "/" : path.startsWith(href);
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
