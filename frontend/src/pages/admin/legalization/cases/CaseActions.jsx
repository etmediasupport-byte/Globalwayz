import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '../../../../components/forms/Field.jsx';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { Panel } from '../../../../components/ui/Panel.jsx';
import { ToggleButton } from '../../../../components/ui/ToggleButton.jsx';
import {
  addNote,
  assignCase,
  changeCaseStatus,
  sendMessage,
} from '../../../../services/casesService.js';
import { getEmailStatus } from '../../../../services/legalizationService.js';
import { LEGALIZATION_KEY, useChange, useReferences, useRefresh } from '../useLegalization.js';

export function StatusPanel({ kind, item }) {
  const refresh = useRefresh();
  const { data: references } = useReferences();
  const isForKind = kind === 'enquiry' ? 'isForEnquiries' : 'isForApplications';
  const statuses = (references?.statuses ?? []).filter(
    (status) => status.id === item.status.id || (status.isActive && status[isForKind]),
  );
  if (!references) return null;
  return (
    <Panel title="Status">
      <RecordForm
        // Starts again after each change.
        key={item.updatedAt}
        fields={[
          { name: 'statusId', label: 'Status', kind: 'select', options: statuses },
          {
            name: 'note',
            label: 'Note for the customer',
            kind: 'textarea',
            optional: true,
            hint: 'The customer sees this with the status. Use an internal note for anything else.',
          },
        ]}
        values={{ statusId: item.status.id }}
        optionsFor={({ options }) => options}
        saveLabel="Update status"
        onSave={async (values) => {
          await changeCaseStatus(kind, item.id, values);
          toast.success('Status updated');
          await refresh();
        }}
      />
    </Panel>
  );
}

export function AssigneePanel({ kind, item }) {
  const { data: references } = useReferences();
  const assign = useChange(({ userId }) => assignCase(kind, item.id, userId));
  const staff = (references?.staff ?? []).filter(
    ({ id, isActive }) => isActive || id === item.assignedTo?.id,
  );
  return (
    <Panel title="Assigned to">
      <Field
        label="Who works on this"
        kind="select"
        options={staff}
        emptyLabel="Nobody"
        value={item.assignedTo?.id ?? ''}
        disabled={assign.isPending || !references}
        onChange={(id) => assign.mutate({ userId: id || null, message: 'Assignment changed' })}
      />
    </Panel>
  );
}

const MODES = {
  message: {
    name: 'Message to the customer',
    label: 'Message',
    button: 'Send message',
    done: 'Message sent',
    send: sendMessage,
  },
  note: {
    name: 'Internal note',
    label: 'Note',
    button: 'Save note',
    done: 'Note saved',
    send: addNote,
    hint: 'Only your team sees this.',
  },
};

/** canMessage: false when the customer cannot be written to any more. */
export function WritePanel({ kind, item, canMessage }) {
  const [chosen, setChosen] = useState('message');
  const [text, setText] = useState('');
  const mode = canMessage ? chosen : 'note';
  const { label, button, done, send, hint } = MODES[mode];
  const { data: isEmailOn } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'email-status'],
    queryFn: getEmailStatus,
  });
  const change = useChange(async () => {
    await send(kind, item.id, text);
    setText('');
  });
  return (
    <Panel title="Write">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          change.mutate({ message: done });
        }}
        className="space-y-4"
      >
        {canMessage && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(MODES).map(([id, { name }]) => (
              <ToggleButton key={id} isOn={id === mode} onClick={() => setChosen(id)}>
                {name}
              </ToggleButton>
            ))}
          </div>
        )}
        <Field
          label={label}
          kind="textarea"
          rows={4}
          maxLength={3000}
          value={text}
          onChange={setText}
          hint={
            hint ??
            (isEmailOn
              ? 'Sent by email, and shown on the tracking page of the customer.'
              : 'Shown on the tracking page of the customer. No email is sent, because emails are not set up.')
          }
        />
        <Button type="submit" disabled={change.isPending || !text.trim()}>
          {change.isPending ? 'Please wait…' : button}
        </Button>
      </form>
    </Panel>
  );
}
