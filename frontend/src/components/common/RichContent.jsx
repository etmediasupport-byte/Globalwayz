import { withMediaAddress } from '../../utils/pageHtml.js';

/**
 * Text from the page editor. Pass only HTML from the API: the server sanitizes it before storing it.
 * The styles are in assets/styles/richContent.css.
 */
export function RichContent({ html, className = '' }) {
  return (
    <div
      className={`rich-content ${className}`}
      dangerouslySetInnerHTML={{ __html: withMediaAddress(html) }}
    />
  );
}
