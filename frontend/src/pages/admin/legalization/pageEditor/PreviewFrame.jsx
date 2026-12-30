import { useEffect, useRef, useState } from 'react';

/** A page of the website as it looks on a screen of some width, made smaller when it does not fit. */
export function PreviewFrame({ src, title, width }) {
  const box = useRef(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setSize({ width: contentRect.width, height: contentRect.height }),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const scale = size ? Math.min(1, size.width / width) : 1;
  return (
    <div ref={box} className="h-[68dvh] overflow-hidden rounded-lg border border-line bg-mist">
      {size && (
        <iframe
          src={src}
          title={title}
          className="mx-auto block origin-top-left bg-white"
          style={{
            width,
            height: size.height / scale,
            marginInline: scale < 1 ? 0 : undefined,
            transform: scale < 1 ? `scale(${scale})` : undefined,
          }}
        />
      )}
    </div>
  );
}
