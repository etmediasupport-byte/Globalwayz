import { keepSelection } from './keepSelection.js';
import { ToolbarMenu } from './ToolbarMenu.jsx';

/** colors: [{ value: '#rrggbb', name }] */
export function ColorMenu({ label, icon, colors, value, onChange }) {
  return (
    <ToolbarMenu label={label} icon={icon} color={value ?? null}>
      {(close) => {
        const choose = (color) => {
          onChange(color);
          close();
        };
        return (
          <div className="w-52">
            <div className="grid grid-cols-6 gap-1.5">
              {colors.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  aria-label={color.name}
                  aria-pressed={color.value === value}
                  title={color.name}
                  onMouseDown={keepSelection}
                  onClick={() => choose(color.value)}
                  style={{ background: color.value }}
                  className="size-7 rounded-md border border-line aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-secondary"
                />
              ))}
            </div>
            <label className="mt-3 flex items-center justify-between gap-3 font-medium">
              Another colour
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#06234b'}
                onChange={(event) => onChange(event.target.value)}
                className="h-9 w-12 cursor-pointer rounded border border-line"
              />
            </label>
            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => choose(null)}
              className="mt-2 min-h-10 w-full rounded-lg text-left font-medium hover:underline"
            >
              Remove colour
            </button>
          </div>
        );
      }}
    </ToolbarMenu>
  );
}
