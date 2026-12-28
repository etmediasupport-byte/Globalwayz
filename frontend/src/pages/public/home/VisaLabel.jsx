import { UserRound } from 'lucide-react';

const MRZ_LENGTH = 36;
const mrz = (text) => text.toUpperCase().replaceAll(' ', '<').padEnd(MRZ_LENGTH, '<');

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-[2.6cqw] text-muted">{label}</dt>
      <dd className="font-display text-[4cqw] leading-tight font-bold">{children}</dd>
    </div>
  );
}

/** Decorative visa sticker. It scales with its container and shows no real data. */
export function VisaLabel({ type }) {
  return (
    <div aria-hidden="true" className="@container">
      <div className="overflow-hidden rounded-[3cqw] border-[0.7cqw] border-primary bg-white shadow-[0_2cqw_6cqw_-2cqw_rgb(0_37_77/0.35)]">
        <div className="flex items-baseline justify-between bg-primary px-[5cqw] py-[2.4cqw] text-white">
          <span className="font-display text-[7cqw] leading-none font-extrabold">VISA</span>
          <span className="text-[3cqw]">Specimen</span>
        </div>
        <div className="grid grid-cols-[27cqw_1fr] gap-[5cqw] px-[5cqw] py-[4.5cqw]">
          <div className="flex aspect-[4/5] items-end justify-center overflow-hidden rounded-[1.5cqw] bg-accent/40 text-primary/50">
            <UserRound className="size-[25cqw] translate-y-[2cqw]" strokeWidth={1.2} />
          </div>
          <dl className="grid grid-cols-2 content-between gap-y-[2cqw]">
            <Field label="Type">{type}</Field>
            <Field label="Entries">Single</Field>
            <Field label="Surname">Traveller</Field>
            <Field label="Given name">Your</Field>
            <Field label="Valid from">Day one</Field>
            <Field label="Valid until">Home again</Field>
          </dl>
        </div>
        <div className="bg-mist px-[5cqw] py-[3cqw] font-mono text-[4.1cqw] leading-snug whitespace-pre text-dark">
          {mrz('V<GWZTRAVELLER<<YOUR')}
          {'\n'}
          {mrz(`${type}<VISA<APPLY`)}
        </div>
      </div>
    </div>
  );
}
