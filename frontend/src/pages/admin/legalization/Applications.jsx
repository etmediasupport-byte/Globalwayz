import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { ApplicationForm } from './ApplicationForm.jsx';
import { CaseList } from './cases/CaseList.jsx';

export function Applications() {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <>
      <CaseList
        kind="application"
        title="Applications"
        emptyText="Add one, or start one from an enquiry."
        action={
          <Button onClick={() => setIsAdding(true)}>
            <Plus aria-hidden="true" className="size-5" />
            Add application
          </Button>
        }
      />
      {isAdding && <ApplicationForm onClose={() => setIsAdding(false)} />}
    </>
  );
}
