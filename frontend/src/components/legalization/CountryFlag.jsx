import { imageUrl } from '../../utils/images.js';

const REGIONAL_A = 0x1f1e6;
const flagCharacter = (isoCode) =>
  String.fromCodePoint(...[...isoCode].map((letter) => REGIONAL_A + letter.charCodeAt(0) - 65));

/** The uploaded flag, or the flag character. Windows shows that as the two letters of the code. */
export function CountryFlag({ country: { flag, isoCode }, className = 'h-5 w-7' }) {
  if (flag) {
    return (
      <img
        src={imageUrl(flag)}
        alt=""
        loading="lazy"
        className={`shrink-0 rounded-xs border border-line object-cover ${className}`}
      />
    );
  }
  return (
    <span aria-hidden="true" className="shrink-0 text-xl leading-none">
      {flagCharacter(isoCode)}
    </span>
  );
}
