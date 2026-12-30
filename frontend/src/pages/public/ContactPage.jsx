import { EnquiryForm } from '../../components/legalization/EnquiryForm.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const META = {
  title: 'Contact us | Globalwayz',
  description: 'Ask us about apostille, attestation and legalization of your documents.',
};

export default function ContactPage() {
  usePageMeta(META);
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-10 sm:py-14 lg:grid-cols-2">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Contact us</h1>
        <p className="mt-4 max-w-prose text-lg leading-relaxed text-muted">
          Tell us which document you have and in which country you will use it. We will answer by
          email or phone.
        </p>
      </div>
      <div className="rounded-xl border border-line bg-white p-5 sm:p-7">
        <EnquiryForm />
      </div>
    </div>
  );
}
