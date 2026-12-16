import { LegalDocumentScreen } from '../components/LegalScreen';
import { privacyPolicy } from '../data/legal';

export default function PrivacyScreen() {
  return <LegalDocumentScreen document={privacyPolicy} />;
}
