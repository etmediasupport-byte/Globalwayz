import { Button } from '../ui/Button.jsx';
import { Modal } from './Modal.jsx';

export function ConfirmModal({ title, confirmLabel, isBusy, onConfirm, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-muted">{children}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" disabled={isBusy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
