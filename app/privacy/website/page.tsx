import PrivacyPolicyContent from "../../components/PrivacyPolicyContent";
import PublicHeader from "../../components/PublicHeader";
import Footer from "../../components/Footer";

export const metadata = {
  title: "Privacy Policy — iPurpose",
};

export default function PrivacyPage() {
  return (
    <>
      <PublicHeader />
      <main className="text-body" style={{ padding: 32, maxWidth: 800, margin: "0 auto", lineHeight: 1.8 }}>
        <PrivacyPolicyContent aiDisclosureHref="/ai-data-sharing/website" />
      </main>

      <Footer />
    </>
  );
}
