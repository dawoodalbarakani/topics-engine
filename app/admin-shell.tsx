"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const groups = [
  {
    title: "مساحة العمل",
    items: [
      { href: "/", label: "نظرة عامة", icon: "grid" },
      { href: "/database", label: "قاعدة البيانات", icon: "database" },
    ],
  },
  {
    title: "إدارة المعرفة",
    items: [
      { href: "/ontologies", label: "الأنطولوجيا", icon: "nodes" },
      { href: "/quran", label: "مستكشف القرآن", icon: "book" },
      { href: "/quran/analytics", label: "التحليلات", icon: "chart" },
      { href: "/quran/patterns", label: "الأنماط اللفظية", icon: "search" },
    ],
  },
];

function Glyph({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    nodes: <><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="M10.8 7.3 6.2 15.7M13.2 7.3l4.6 8.4M7.5 18h9" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z" /><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h8" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-7" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] ?? paths.grid}</svg>;
}

function pageTitle(pathname: string) {
  if (pathname === "/") return "نظرة عامة";
  if (pathname === "/database") return "مركز عمليات قاعدة البيانات";
  if (pathname === "/ontologies") return "إدارة الأنطولوجيا";
  if (pathname.includes("/governance")) return "حوكمة المعرفة";
  if (pathname.startsWith("/ontologies/")) return "مساحة الأنطولوجيا";
  if (pathname === "/quran") return "مستكشف القرآن";
  if (pathname.startsWith("/quran/analytics")) return "تحليلات القرآن";
  if (pathname.startsWith("/quran/patterns")) return "الأنماط اللفظية";
  if (pathname.startsWith("/quran/")) return "تفاصيل الآية";
  return "Topics Engine";
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [light, setLight] = useState(false);

  function toggleTheme() {
    const next = !light;
    setLight(next);
    document.documentElement.classList.toggle("light", next);
  }

  return (
    <div className="admin-root" dir="rtl">
      {mobileOpen && <button className="sidebar-scrim" aria-label="إغلاق القائمة" onClick={() => setMobileOpen(false)} />}
      <aside className={`admin-sidebar ${mobileOpen ? "is-open" : ""}`}>
        <Link href="/" className="admin-brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark">T</span>
          <span><strong>Topics Engine</strong><small>منصة إدارة المعرفة</small></span>
        </Link>
        <div className="sidebar-divider" />
        {groups.map((group) => (
          <section className="nav-group" key={group.title}>
            <p className="nav-group-title">{group.title}</p>
            {group.items.map((item) => {
              const active = item.href === "/" ? pathname === "/" : item.href === "/quran"
                ? pathname === "/quran" || (pathname.startsWith("/quran/") && !pathname.startsWith("/quran/analytics") && !pathname.startsWith("/quran/patterns"))
                : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`admin-nav-link ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <Glyph name={item.icon} />
                  <span>{item.label}</span>
                  {active && <i />}
                </Link>
              );
            })}
          </section>
        ))}
        <div className="sidebar-bottom">
          <span className="system-indicator" />
          <span>النظام يعمل</span>
          <small>SQLite · Local engine</small>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-header">
          <div className="header-leading">
            <button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="فتح القائمة">
              <span className="menu-lines" />
            </button>
            <div className="header-breadcrumb"><span>مساحة العمل</span><b>/</b><strong>{pageTitle(pathname)}</strong></div>
          </div>
          <div className="header-actions">
            <span className="header-environment"><i /> بيئة العمل</span>
            <button className="icon-button theme-button" onClick={toggleTheme} aria-label={light ? "تفعيل الوضع الداكن" : "تفعيل الوضع الفاتح"} title="تغيير المظهر">
              {light ? "☾" : "☼"}
            </button>
          </div>
        </header>
        <div className="admin-content">{children}</div>
        <footer className="admin-footer"><span>Topics Engine</span><span>محرك مستقل للموضوعات والمعرفة</span></footer>
      </div>
    </div>
  );
}
