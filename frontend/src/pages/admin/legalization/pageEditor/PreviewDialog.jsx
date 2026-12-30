import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { ToggleButton } from '../../../../components/ui/ToggleButton.jsx';
import { PreviewFrame } from './PreviewFrame.jsx';

const SCREENS = [
  { id: 'computer', name: 'Computer', width: 1280 },
  { id: 'tablet', name: 'Tablet', width: 768 },
  { id: 'phone', name: 'Phone', width: 375 },
];

/** The whole page as customers will see it once it is published. src: its preview address. */
export function PreviewDialog({ title, src, onClose }) {
  const [screen, setScreen] = useState(SCREENS[0]);
  return (
    <Modal title={`Preview: ${title}`} isWide onClose={onClose}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {SCREENS.map((item) => (
          <ToggleButton key={item.id} isOn={item === screen} onClick={() => setScreen(item)}>
            {item.name}
          </ToggleButton>
        ))}
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline"
        >
          Open in a new tab
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      </div>
      <PreviewFrame src={src} title="Preview of the page" width={screen.width} />
    </Modal>
  );
}
