import { getSchema } from '@tiptap/react';
import { expect, it } from 'vitest';
import { EXTENSIONS } from './extensions.js';

// The server refuses anything else. When this changes, change cms.document.js in the backend too.
it('supports exactly what the server accepts', () => {
  const { nodes, marks } = getSchema(EXTENSIONS);
  expect(Object.keys(nodes).sort()).toEqual([
    'blockquote',
    'bulletList',
    'doc',
    'hardBreak',
    'heading',
    'horizontalRule',
    'image',
    'listItem',
    'orderedList',
    'paragraph',
    'table',
    'tableCell',
    'tableHeader',
    'tableRow',
    'text',
  ]);
  expect(Object.keys(marks).sort()).toEqual([
    'bold',
    'italic',
    'link',
    'strike',
    'textStyle',
    'underline',
  ]);
});
