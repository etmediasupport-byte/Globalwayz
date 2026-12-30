import { mergeAttributes, Node } from '@tiptap/react';
import { imageUrl } from '../../utils/images.js';
import { imageNameIn } from '../../utils/pageHtml.js';

const MIN_WIDTH = 60;

/** Draws the image with a handle to resize it. */
function createView({ node: first, getPos, editor }) {
  const dom = document.createElement('div');
  dom.className = 'editor-image';
  const frame = dom.appendChild(document.createElement('div'));
  frame.className = 'editor-image-frame';
  const image = frame.appendChild(document.createElement('img'));
  image.draggable = false;
  const notice = frame.appendChild(document.createElement('span'));
  notice.className = 'editor-image-notice';
  notice.textContent = 'No alt text';
  const handle = frame.appendChild(document.createElement('span'));
  handle.className = 'editor-image-handle';
  handle.title = 'Drag to resize';

  let node = first;
  const show = () => {
    const { src, alt, width, textAlign } = node.attrs;
    if (image.dataset.name !== src) {
      image.dataset.name = src;
      image.src = imageUrl(src);
    }
    image.alt = alt ?? '';
    notice.hidden = Boolean(alt);
    image.style.width = width ? `${width}px` : '';
    dom.style.textAlign = textAlign ?? '';
  };
  show();

  handle.addEventListener('pointerdown', (down) => {
    down.preventDefault();
    const start = image.offsetWidth;
    // A centered image grows on both sides, so it follows the pointer only at double speed.
    const speed = node.attrs.textAlign === 'center' ? 2 : 1;
    const direction = node.attrs.textAlign === 'right' ? -1 : 1;
    let width = start;
    const move = ({ clientX }) => {
      const wanted = start + (clientX - down.clientX) * speed * direction;
      width = Math.round(Math.min(dom.offsetWidth, Math.max(MIN_WIDTH, wanted)));
      image.style.width = `${width}px`;
    };
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      if (width === start) return;
      editor.view.dispatch(
        editor.state.tr.setNodeMarkup(getPos(), undefined, { ...node.attrs, width }),
      );
    };
    handle.setPointerCapture(down.pointerId);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', stop, { once: true });
  });

  return {
    dom,
    update(next) {
      if (next.type !== node.type) return false;
      node = next;
      show();
      return true;
    },
    stopEvent: ({ target }) => target === handle,
    ignoreMutation: () => true,
  };
}

/** An uploaded image. src is only its file name, so pages do not depend on the server's address. */
export const ImageNode = Node.create({
  name: 'image',
  group: 'block',
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => imageNameIn(element.getAttribute('src')),
        renderHTML: ({ src }) => ({ src: imageUrl(src) }),
      },
      alt: { default: '' },
      width: {
        default: null,
        parseHTML: (element) => parseInt(element.getAttribute('width'), 10) || null,
      },
    };
  },

  parseHTML() {
    // Images of other websites are left out. They could change or disappear at any time.
    return [
      { tag: 'img[src]', getAttrs: (element) => (imageNameIn(element.getAttribute('src')) ? {} : false) },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return createView;
  },
});
