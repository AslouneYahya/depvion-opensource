import { Footer } from "./Footer";
import { Nav } from "./Nav";

/** Wraps marketing pages with the same nav + footer as the home page. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main className="min-h-[60vh]">{children}</main>
      <Footer />
    </>
  );
}
