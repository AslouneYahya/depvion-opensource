import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/sections/Hero";
import { SocialProof } from "@/components/sections/SocialProof";
import { Demo } from "@/components/sections/Demo";
import { Features } from "@/components/sections/Features";
import { Ecosystems } from "@/components/sections/Ecosystems";
import { CliShowcase } from "@/components/sections/CliShowcase";
import { Comparison } from "@/components/sections/Comparison";
import { Faq } from "@/components/sections/Faq";

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <SocialProof />
        <Demo />
        <Features />
        <Ecosystems />
        <CliShowcase />
        <Comparison />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
