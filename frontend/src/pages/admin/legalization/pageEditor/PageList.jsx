import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../../components/tables/ListPanel.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { PAGE_KINDS, pageEditorPath, TEMPLATE_KINDS } from '../../../../utils/pageTarget.js';
import { useReferences } from '../useLegalization.js';
import { pageColumns, pageFilters, pagesQuery } from './pageLists.jsx';

const isKind =
  (...kinds) =>
  ({ kind }) =>
    kinds.includes(kind);

const place = (name, label, options, extra) => ({ name, label, kind: 'select', options, ...extra });
const FIELDS = [
  place('kind', 'What is the page about?', PAGE_KINDS, { initial: 'SERVICE' }),
  place('serviceId', 'Service', 'services', { showIf: isKind('SERVICE') }),
  place('countryId', 'Destination country', 'countries', {
    emptyLabel: 'Any destination',
    showIf: isKind('SERVICE'),
    hint: 'Leave the places empty to build the page that the whole service uses.',
  }),
  place('originCountryId', 'Issuing country', 'countries', {
    emptyLabel: 'Any country',
    showIf: isKind('SERVICE'),
  }),
  place('stateId', 'Issuing state', 'states', {
    emptyLabel: 'Any state',
    filterOption: (state, { originCountryId }) => state.countryId === originCountryId,
    showIf: ({ kind, originCountryId }) => kind === 'SERVICE' && Boolean(originCountryId),
  }),
  place('cityId', 'Issuing city', 'cities', {
    emptyLabel: 'Any city',
    filterOption: (city, { stateId }) => city.stateId === stateId,
    showIf: ({ kind, stateId }) => kind === 'SERVICE' && Boolean(stateId),
  }),
  place('ownId', 'Country', 'countries', { showIf: isKind('COUNTRY') }),
  place('ownStateId', 'State', 'states', { showIf: isKind('STATE') }),
  place('ownCityId', 'City', 'cities', { showIf: isKind('CITY') }),
];

const OWN = { COUNTRY: ['ownId', 'countryId'], STATE: ['ownStateId', 'stateId'], CITY: ['ownCityId', 'cityId'] };

function toTarget(values) {
  const [field, key] = OWN[values.kind] ?? ['serviceId', 'serviceId'];
  if (!values[field]) {
    throw Object.assign(new Error('Choose one'), {
      details: [{ field, message: 'Choose one from the list' }],
    });
  }
  return values.kind === 'SERVICE' ? values : { kind: values.kind, [key]: values[field] };
}

/** Every page made in the page builder. */
export function PageList() {
  const navigate = useNavigate();
  const references = useReferences();
  const [isAdding, setIsAdding] = useState(false);
  const optionsFor = ({ options }) =>
    typeof options === 'string'
      ? (references.data?.[options] ?? []).map((option) => ({
          ...option,
          name: option.fullName ?? option.name,
        }))
      : options;

  return (
    <>
      <div className="mb-5 rounded-xl border border-line bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold">Standard pages</h2>
        <p className="mt-1 max-w-3xl text-muted">
          The sections, order and general texts of every page that has none of its own. Until you publish
          them, customers see the standard order without these texts.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {TEMPLATE_KINDS.map(({ id, name }) => (
            <Button key={id} variant="outline" onClick={() => navigate(pageEditorPath({ kind: id }))}>
              <Pencil aria-hidden="true" className="size-5" />
              {name}
            </Button>
          ))}
        </div>
      </div>
      <ListPanel
        title="Pages"
        intro="Pages built from sections, such as a price calculator, steps, questions and texts. A combination without a page of its own shows the closest wider one, and last the page of the service. A city shows the page of its state. Everything else shows the standard page."
        searchHint="Search service or place"
        {...pagesQuery}
        filters={pageFilters}
        columns={pageColumns}
        action={
          <Button disabled={!references.data} onClick={() => setIsAdding(true)}>
            <Plus aria-hidden="true" className="size-5" />
            Build a page
          </Button>
        }
        renderActions={(page) => (
          <IconButton
            label={`Edit ${page.title}`}
            icon={Pencil}
            onClick={() => navigate(pageEditorPath(page.target))}
          />
        )}
        emptyText="Build the first page to begin."
      />
      {isAdding && (
        <Modal title="Build a page" onClose={() => setIsAdding(false)}>
          <RecordForm
            fields={FIELDS}
            values={{}}
            optionsFor={optionsFor}
            saveLabel="Open the page builder"
            onSave={async (values) => navigate(pageEditorPath(toTarget(values)))}
            onCancel={() => setIsAdding(false)}
          />
        </Modal>
      )}
    </>
  );
}
