import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from './Button.jsx';

/** Copies a text. children: what the button says. */
export function CopyButton({ text, children, ...props }) {
  const [isCopied, setIsCopied] = useState(false);
  const Icon = isCopied ? Check : Copy;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch {
      toast.error('Your browser did not allow copying. Select the text and copy it yourself.');
    }
  };
  return (
    <Button variant="outline" onClick={copy} {...props}>
      <Icon aria-hidden="true" className="size-5" />
      <span aria-live="polite">{isCopied ? 'Copied' : children}</span>
    </Button>
  );
}
