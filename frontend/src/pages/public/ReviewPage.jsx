import { useQuery } from '@tanstack/react-query';
import { Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LoadingScreen } from '../../components/common/LoadingScreen.jsx';
import { Field, FieldError } from '../../components/forms/Field.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { LoadError } from '../../components/ui/LoadError.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';
import { openReview, sendReview } from '../../services/legalizationService.js';
import { smallPicture } from '../../utils/smallPicture.js';

const META = { title: 'Write a review | Globalwayz' };
const STARS = ['Very bad', 'Bad', 'Okay', 'Good', 'Very good'];

function Rating({ value, onChange, error }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">Your rating</legend>
      <div className="flex">
        {STARS.map((name, index) => (
          <label
            key={name}
            title={name}
            className="cursor-pointer rounded-lg p-1.5 has-focus-visible:outline-3 has-focus-visible:outline-secondary"
          >
            <input
              type="radio"
              name="rating"
              aria-label={`${index + 1} out of 5, ${name}`}
              checked={value === index + 1}
              onChange={() => onChange(index + 1)}
              className="sr-only"
            />
            <Star
              aria-hidden="true"
              className={`size-8 text-secondary ${index < value ? 'fill-current' : ''}`}
            />
          </label>
        ))}
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}

function Picture({ value, onChange, error }) {
  const [problem, setProblem] = useState('');
  const [address, setAddress] = useState('');
  useEffect(() => () => URL.revokeObjectURL(address), [address]);

  const choose = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const picture = await smallPicture(file);
      setProblem('');
      setAddress(URL.createObjectURL(picture));
      onChange(picture);
    } catch {
      setProblem('This picture could not be read. Choose a JPEG, PNG or WebP image.');
    }
  };

  return (
    <div>
      <p className="mb-1.5 font-semibold">
        A picture of you <span className="font-normal text-muted">(optional)</span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {value && <img src={address} alt="Your picture" className="size-16 rounded-full" />}
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-primary/50 px-4 font-semibold hover:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary">
          {value ? 'Choose another' : 'Choose a picture'}
          <input
            type="file"
            aria-label="A picture of you"
            accept="image/jpeg,image/png,image/webp"
            onChange={choose}
            className="sr-only"
          />
        </label>
        {value && (
          <Button variant="outline" onClick={() => onChange(null)}>
            <Trash2 aria-hidden="true" className="size-5" />
            Remove
          </Button>
        )}
      </div>
      <FieldError message={problem || error} />
    </div>
  );
}

const messagesOf = ({ details, message }) => {
  const errors = Object.fromEntries(
    (details ?? []).map((detail) => [detail.field.replace(/^body\./, ''), detail.message]),
  );
  return Object.keys(errors).length > 0 ? errors : { form: message };
};

function ReviewForm({ token, about, onSent }) {
  const [values, setValues] = useState({
    customerName: about.customerName,
    rating: 0,
    text: '',
    image: null,
    hasConsent: false,
  });
  const [errors, setErrors] = useState({});
  const [isSending, setIsSending] = useState(false);
  const field = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (value) => {
      setValues((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  const send = async (event) => {
    event.preventDefault();
    setIsSending(true);
    try {
      await sendReview({ token, ...values });
      onSent();
    } catch (error) {
      setErrors(messagesOf(error));
      setIsSending(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="space-y-6">
      <Rating {...field('rating')} />
      <Field label="Your review" kind="textarea" rows={6} maxLength={3000} {...field('text')} />
      <Field
        label="Your name"
        maxLength={120}
        hint="Shown with your review. You can shorten it, for example to your first name."
        {...field('customerName')}
      />
      <Picture {...field('image')} />
      <Field
        label="This is my own experience, and Globalwayz may show my review, name and picture on its website."
        kind="checkbox"
        {...field('hasConsent')}
      />
      {errors.form && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
          {errors.form}
        </p>
      )}
      <Button type="submit" disabled={isSending}>
        {isSending ? 'Please wait…' : 'Send review'}
      </Button>
    </form>
  );
}

function Review({ token }) {
  const [isSent, setIsSent] = useState(false);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['review', token],
    queryFn: ({ signal }) => openReview(token, { signal }),
    enabled: Boolean(token),
    retry: false,
    // What was typed must stay when the customer comes back to this tab.
    staleTime: Infinity,
  });

  if (isSent || data?.isSent) {
    return (
      <p role="status" className="text-lg">
        {isSent
          ? 'Thank you for your review. We read it before it appears on the website.'
          : 'You already sent a review of this application. Thank you.'}
      </p>
    );
  }
  if (!token || error?.code === 'LINK_ENDED' || error?.status === 422) {
    return (
      <p role="alert" className="text-lg">
        This link does not work. It may be incomplete or too old. Please ask us for a new one.
      </p>
    );
  }
  if (error) return <LoadError title="The page could not be loaded" error={error} onRetry={refetch} />;
  if (isPending) return <LoadingScreen />;
  return (
    <>
      <p className="mb-8 text-lg text-muted">
        How was our help with {[data.service, data.country && `for ${data.country}`].filter(Boolean).join(' ')}?
      </p>
      <ReviewForm token={token} about={data} onSent={() => setIsSent(true)} />
    </>
  );
}

/** The secret of the link comes after the #, so it is never sent to a server as part of an address. */
export default function ReviewPage() {
  usePageMeta(META);
  const token = useLocation().hash.slice(1);
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      <h1 className="mb-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Write a review</h1>
      <Review key={token} token={token} />
    </div>
  );
}
