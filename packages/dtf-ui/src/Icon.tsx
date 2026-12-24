import type { CSSProperties } from 'react';
import type { IconName } from './icons';

export interface IconProps {
  name: IconName;
  /** Width and height in px. */
  size: number;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
}

/** An icon of the site's sprite, which is served at /spritemap.svg. */
export function Icon({ name, size, className, style, onClick }: IconProps) {
  return (
    <svg width={size} height={size} className={className} style={style} onClick={onClick}>
      <use href={`/spritemap.svg#sprite-${name}`} />
    </svg>
  );
}
