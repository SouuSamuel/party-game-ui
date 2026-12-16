import { LegalDocumentScreen } from '../components/LegalScreen';
import { termsOfUse } from '../data/legal';

export default function TermsScreen() {
  return <LegalDocumentScreen document={termsOfUse} />;
}
