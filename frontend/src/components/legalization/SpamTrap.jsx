import { useId } from 'react';

/** Out of sight for people. Only automated spam fills it in. Send its value as "website". */
export function SpamTrap({ ref }) {
  const id = useId();
  return (
    <div aria-hidden="true" className="sr-only">
      <label htmlFor={id}>Leave this empty</label>
      <input id={id} ref={ref} name="website" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
