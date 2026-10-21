import "@/components/home/home.css";
import HomeNav from "@/components/home/HomeNav";
import HomeHero from "@/components/home/HomeHero";
import CapabilitiesSection from "@/components/home/CapabilitiesSection";
import IntelligenceSection from "@/components/home/IntelligenceSection";
import AppPreviewSection from "@/components/home/AppPreviewSection";
import AboutSection from "@/components/home/AboutSection";
import PricingSection from "@/components/home/PricingSection";
import ContactSection from "@/components/home/ContactSection";
import ClosingCta from "@/components/home/ClosingCta";
import HomeFooter from "@/components/home/HomeFooter";
import usePageMeta from "@/lib/usePageMeta";

// Public landing page shown at "/" to visitors who are not signed in.
// Signed-in users continue to land on the Command Center (see App.jsx).
export default function Home() {
  usePageMeta({
    title: "FMM DrillSense · Drilling intelligence platform",
    description: "FMM DrillSense brings real-time drilling monitoring, kick-risk alerts, well-control tools and engineering calculators together to support better-informed well operations.",
    path: "/",
  });

  return (
    <div className="ds-home" id="top" tabIndex={-1}>
      <div id="ds-top-sentinel" className="ds-sentinel" aria-hidden="true" />
      <a href="#main" className="ds-skip">Skip to content</a>
      <HomeNav />
      <main id="main" tabIndex={-1}>
        <HomeHero />
        <CapabilitiesSection />
        <IntelligenceSection />
        <AppPreviewSection />
        <AboutSection />
        <PricingSection />
        <ContactSection />
        <ClosingCta />
      </main>
      <HomeFooter />
    </div>
  );
}
