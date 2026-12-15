import PolicyContent from '../components/PolicyContent';
import PrivacyLayout from '../components/PrivacyLayout';
import { aiDataSharingContent } from '@/lib/aiDataSharingContent';

export const metadata = { title: 'AI Data Sharing — iPurpose' };

export default function AiDataSharingPage() {
  return (
    <PrivacyLayout current="ai-data-sharing">
      <PolicyContent blocks={aiDataSharingContent} />
    </PrivacyLayout>
  );
}
