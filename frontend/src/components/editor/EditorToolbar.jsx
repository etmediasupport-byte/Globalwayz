import { useEditorState } from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Highlighter,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  TextQuote,
  Underline,
  Undo2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ColorMenu } from './ColorMenu.jsx';
import { ImageBar } from './ImageBar.jsx';
import { LinkDialog } from './LinkDialog.jsx';
import { TableBar } from './TableBar.jsx';
import { keepSelection } from './keepSelection.js';

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64].map((size) => `${size}px`);
const TEXT_COLORS = [
  { value: '#06234b', name: 'Navy' },
  { value: '#005b9f', name: 'Blue' },
  { value: '#00706d', name: 'Teal' },
  { value: '#1a7f37', name: 'Green' },
  { value: '#b42318', name: 'Red' },
  { value: '#b54708', name: 'Orange' },
  { value: '#6b3fa0', name: 'Purple' },
  { value: '#000000', name: 'Black' },
  { value: '#475467', name: 'Dark grey' },
  { value: '#667085', name: 'Grey' },
  { value: '#d0d5dd', name: 'Light grey' },
  { value: '#ffffff', name: 'White' },
];
const BACKGROUND_COLORS = [
  { value: '#fff3a3', name: 'Yellow' },
  { value: '#ffd9b0', name: 'Orange' },
  { value: '#ffd6d6', name: 'Red' },
  { value: '#e6d9ff', name: 'Purple' },
  { value: '#cfe8ff', name: 'Blue' },
  { value: '#c4f1ee', name: 'Teal' },
  { value: '#d1f2d6', name: 'Green' },
  { value: '#eaecf0', name: 'Grey' },
  { value: '#06234b', name: 'Navy' },
  { value: '#005b9f', name: 'Dark blue' },
  { value: '#000000', name: 'Black' },
  { value: '#ffffff', name: 'White' },
];

// Each: [label, icon, command, arguments, whether it is on]
const MARKS = [
  ['Bold', Bold, 'toggleBold', [], (editor) => editor.isActive('bold')],
  ['Italic', Italic, 'toggleItalic', [], (editor) => editor.isActive('italic')],
  ['Underline', Underline, 'toggleUnderline', [], (editor) => editor.isActive('underline')],
  ['Strikethrough', Strikethrough, 'toggleStrike', [], (editor) => editor.isActive('strike')],
];
const alignment = (label, icon, value) => [
  label,
  icon,
  'setTextAlign',
  [value],
  (editor) => editor.isActive({ textAlign: value }),
];
const ALIGNMENTS = [
  alignment('Align left', AlignLeft, 'left'),
  alignment('Align center', AlignCenter, 'center'),
  alignment('Align right', AlignRight, 'right'),
  alignment('Justify', AlignJustify, 'justify'),
];
const BLOCKS = [
  ['Bulleted list', List, 'toggleBulletList', [], (editor) => editor.isActive('bulletList')],
  ['Numbered list', ListOrdered, 'toggleOrderedList', [], (editor) => editor.isActive('orderedList')],
  ['Quote', TextQuote, 'toggleBlockquote', [], (editor) => editor.isActive('blockquote')],
  ['Divider', Minus, 'setHorizontalRule', [], () => false],
];
const TOGGLES = [...MARKS, ...ALIGNMENTS, ...BLOCKS];

/** What the buttons show for the current selection. */
const readState = ({ editor }) => {
  const { fontSize = null, color = null, backgroundColor = null } = editor.getAttributes('textStyle');
  return {
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    level: editor.getAttributes('heading').level ?? 0,
    on: TOGGLES.filter(([, , , , isOn]) => isOn(editor)).map(([label]) => label),
    fontSize,
    color,
    backgroundColor,
    isLink: editor.isActive('link'),
    isTable: editor.isActive('table'),
    image: editor.isActive('image') ? editor.getAttributes('image') : null,
  };
};

function ToolButton({ label, icon: Icon, isOn, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isOn}
      title={label}
      onMouseDown={keepSelection}
      className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-mist disabled:opacity-35 aria-pressed:bg-primary aria-pressed:text-white"
      {...props}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-6 w-px bg-line" />;
const SELECT = 'h-10 rounded-lg border border-line bg-white px-2 font-medium hover:border-primary';

/** onImages(files) uploads images and adds them at the cursor. */
export function EditorToolbar({ editor, onImages }) {
  const state = useEditorState({ editor, selector: readState });
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const fileInput = useRef(null);
  const run = (command, ...args) => {
    const chain = editor.chain().focus();
    chain[command](...args).run();
  };

  const toggles = (list) =>
    list.map(([label, icon, command, args]) => (
      <ToolButton
        key={label}
        label={label}
        icon={icon}
        isOn={command === 'setHorizontalRule' ? undefined : state.on.includes(label)}
        onClick={() => run(command, ...args)}
      />
    ));

  return (
    <>
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap items-center gap-0.5 px-2 py-1.5"
      >
        <ToolButton label="Undo" icon={Undo2} disabled={!state.canUndo} onClick={() => run('undo')} />
        <ToolButton label="Redo" icon={Redo2} disabled={!state.canRedo} onClick={() => run('redo')} />
        <Divider />
        <select
          aria-label="Text type"
          value={state.level}
          onChange={(event) => {
            const level = Number(event.target.value);
            if (level) run('setHeading', { level });
            else run('setParagraph');
          }}
          className={SELECT}
        >
          <option value={0}>Paragraph</option>
          {[1, 2, 3, 4, 5, 6].map((level) => (
            <option key={level} value={level}>
              Heading {level}
            </option>
          ))}
        </select>
        <select
          aria-label="Font size"
          value={state.fontSize ?? ''}
          onChange={(event) =>
            event.target.value ? run('setFontSize', event.target.value) : run('unsetFontSize')
          }
          className={`${SELECT} ml-1`}
        >
          <option value="">Normal size</option>
          {[...new Set([...FONT_SIZES, state.fontSize].filter(Boolean))].map((size) => (
            <option key={size} value={size}>
              {parseFloat(size)}
            </option>
          ))}
        </select>
        <Divider />
        {toggles(MARKS)}
        <ColorMenu
          label="Text colour"
          icon={Baseline}
          colors={TEXT_COLORS}
          value={state.color}
          onChange={(color) => (color ? run('setColor', color) : run('unsetColor'))}
        />
        <ColorMenu
          label="Background colour"
          icon={Highlighter}
          colors={BACKGROUND_COLORS}
          value={state.backgroundColor}
          onChange={(color) => (color ? run('setBackgroundColor', color) : run('unsetBackgroundColor'))}
        />
        <ToolButton label="Clear formatting" icon={RemoveFormatting} onClick={() => run('unsetAllMarks')} />
        <Divider />
        {toggles(ALIGNMENTS)}
        <Divider />
        {toggles(BLOCKS)}
        <Divider />
        <ToolButton
          label="Link"
          icon={LinkIcon}
          isOn={state.isLink}
          onClick={() => setIsLinkOpen(true)}
        />
        <ToolButton label="Image" icon={ImagePlus} onClick={() => fileInput.current.click()} />
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          aria-label="Choose images"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            onImages([...event.target.files]);
            event.target.value = '';
          }}
        />
        <ToolButton
          label="Table"
          icon={Table}
          disabled={state.isTable}
          onClick={() => run('insertTable', { rows: 3, cols: 3, withHeaderRow: true })}
        />
      </div>
      {state.isTable && <TableBar editor={editor} />}
      {state.image && <ImageBar editor={editor} attrs={state.image} />}
      {isLinkOpen && <LinkDialog editor={editor} onClose={() => setIsLinkOpen(false)} />}
    </>
  );
}
