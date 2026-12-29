import { useEffect } from 'react';

/** Sets the page title and description, and puts the website's defaults back on leaving. */
export function usePageMeta(meta) {
  const { title, description } = meta ?? {};
  useEffect(() => {
    if (!title) return undefined;
    const tag = document.querySelector('meta[name="description"]');
    const previous = { title: document.title, description: tag?.content };
    document.title = title;
    if (tag && description) tag.content = description;
    return () => {
      document.title = previous.title;
      if (tag) tag.content = previous.description;
    };
  }, [title, description]);
}
