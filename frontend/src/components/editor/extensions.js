import { TableKit } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { BackgroundColor, Color, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { StarterKit } from '@tiptap/starter-kit';
import { isSafeHref } from '../../utils/pageHtml.js';
import { ImageNode } from './imageNode.js';

/**
 * Everything the page editor supports. The server accepts only what it knows, so add anything new to
 * backend/src/modules/cms/cms.document.js as well.
 */
export const EXTENSIONS = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    link: {
      openOnClick: false,
      defaultProtocol: 'https',
      isAllowedUri: (address) => isSafeHref(address ?? ''),
      HTMLAttributes: { target: null, rel: null },
    },
  }),
  TextStyle,
  Color,
  BackgroundColor,
  FontSize,
  TextAlign.configure({ types: ['heading', 'paragraph', 'image'] }),
  TableKit.configure({ table: { resizable: true, cellMinWidth: 60 } }),
  ImageNode,
  Placeholder.configure({ placeholder: 'Write here, or import a Word document' }),
];
