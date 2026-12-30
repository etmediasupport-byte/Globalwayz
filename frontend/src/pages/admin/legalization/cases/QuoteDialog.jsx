import { toast } from 'sonner';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { CURRENCIES } from '../../../../constants/pricing.js';
import { reviseQuote } from '../../../../services/casesService.js';
import { lineText } from '../../../../utils/pricing.js';
import { useRefresh } from '../useLegalization.js';

const AMOUNT = { name: 'amount', label: 'Amount', inputMode: 'decimal', placeholder: '1500' };
const FIELDS = [
  { name: 'currency', label: 'Currency', kind: 'select', options: CURRENCIES },
  {
    name: 'lines',
    label: 'Charges',
    kind: 'rows',
    rowName: 'Charge',
    newRow: { name: '', amount: '', isTaxable: false },
    columns: [
      { name: 'name', label: 'Name for the customer' },
      AMOUNT,
      { name: 'isTaxable', label: 'Add tax to this charge', kind: 'checkbox' },
    ],
  },
  {
    name: 'discounts',
    label: 'Discounts',
    kind: 'rows',
    rowName: 'Discount',
    newRow: { name: '', amount: '' },
    columns: [{ name: 'name', label: 'Name for the customer' }, AMOUNT],
  },
  {
    name: 'taxes',
    label: 'Taxes',
    kind: 'rows',
    rowName: 'Tax',
    newRow: { name: 'GST', rate: '' },
    hint: 'Added after discounts, only to charges that are marked for tax.',
    columns: [
      { name: 'name', label: 'Name for the customer' },
      { name: 'rate', label: 'Percentage', inputMode: 'decimal', placeholder: '18' },
    ],
  },
  {
    name: 'reason',
    label: 'Reason',
    kind: 'textarea',
    hint: 'Kept in the history. The customer sees it with the new price.',
  },
];

const toValues = (quote) => ({
  currency: quote?.currency ?? 'INR',
  lines: (quote?.lines ?? [])
    .filter(({ amount }) => Number(amount))
    .map((line) => ({
      name: lineText(line),
      amount: line.amount,
      isTaxable: Boolean(line.isTaxable),
    })),
  discounts: (quote?.discounts ?? []).map(({ name, amount }) => ({ name, amount })),
  taxes: (quote?.taxes ?? []).map(({ name, rate }) => ({ name, rate })),
});

/** Replaces the calculated price. The server works out the total. */
export function QuoteDialog({ kind, item, onClose }) {
  const refresh = useRefresh();
  return (
    <Modal title={item.total === null ? 'Set the price' : 'Revise the price'} onClose={onClose}>
      <p className="mb-5 text-muted">
        The new price stays until you change it again, or until a choice that affects the price is
        changed. The earlier price is kept in the history.
      </p>
      <RecordForm
        fields={FIELDS}
        values={toValues(item.quote)}
        optionsFor={({ options }) => options}
        saveLabel="Save price"
        onCancel={onClose}
        onSave={async (values) => {
          await reviseQuote(kind, item.id, values);
          toast.success('Price saved');
          onClose();
          await refresh();
        }}
      />
    </Modal>
  );
}
