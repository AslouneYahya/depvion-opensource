import Link from "next/link";
import { Logo } from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Contact", href: "mailto:hello@depvion.com" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border mt-32">
      <div className="mx-auto max-w-7xl px-6 py-16 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 space-y-4">
          <Logo />
          <p className="text-sm text-ink-muted max-w-xs">
            The dependency security scanner that doesn't need your repo, your
            demo call, or your credit card.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h4 className="text-xs uppercase tracking-wider text-ink-subtle mb-3">
              {col.title}
            </h4>
            <ul className="space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="text-ink-muted hover:text-ink transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto max-w-7xl px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-ink-subtle">
          <p>© {new Date().getFullYear()} Depvion. Built for devs.</p>
          <p>
            Powered by{" "}
            <a
              href="https://osv.dev"
              className="hover:text-ink transition-colors"
              target="_blank"
              rel="noreferrer"
            >
              OSV.dev
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
