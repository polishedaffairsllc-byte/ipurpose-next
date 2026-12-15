import PrivacyLayout from '../components/PrivacyLayout';
import PrivacyPolicyContent from '../components/PrivacyPolicyContent';

export const metadata = { title: 'Privacy Policy — iPurpose' };

export default function PrivacyPage() {
  return (
    <PrivacyLayout current="privacy">
      <PrivacyPolicyContent aiDisclosureHref="/ai-data-sharing" />
    </PrivacyLayout>
  );
}
