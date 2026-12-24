import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { cx } from '../lib/cx';
import './media.css';

export interface MediaData {
  /** Width divided by height. */
  ratio: number;
  /** In px. Without it the media fills its parent. */
  width?: number;
  height?: number;
  /** Shrinks with its parent. */
  fluid?: boolean;
  /** Average colour, shown until the picture loads. */
  color?: string;
  /** Tiny blurred picture, shown until the picture loads. */
  preview?: string;
  /** In px. Without it a rounded media is a circle. */
  radius?: number;
  rounded?: boolean;
  bordered?: boolean;
  /** Fills a parent of another shape. */
  cropped?: boolean;
  /** Opens at full size on click. */
  zoom?: boolean;
  /** Addresses for screens of 1x and 2x. */
  webp?: string[];
  src?: string[];
  /** Makes it a video. */
  poster?: string;
  /** The video has a layer for controls. */
  player?: boolean;
  /** Stays a placeholder: the site had not loaded it yet when it was recorded. */
  pending?: boolean;
}
export interface MediaProps extends MediaData {
  className?: string;
  onClick?: () => void;
}

export const srcSet = ([one, two]: string[]) => (two ? `${one}, ${two} 2x` : one);

export function Media({ ratio, width, height, fluid, color, preview, radius, rounded, bordered, cropped, zoom, webp, src, poster, player, pending, className, onClick }: MediaProps) {
  const img = useRef<HTMLImageElement>(null);
  const [ready, setLoaded] = useState(Boolean(poster));
  const loaded = ready && !pending;
  useLayoutEffect(() => { if (img.current?.complete) setLoaded(true); }, []);
  // With min() a picture doesn't stretch a grid or flex parent that is narrower than it.
  const style = { aspectRatio: String(ratio), width: fluid && width ? `min(${width}px, 100%)` : width, height, maxWidth: fluid ? '100%' : 'none', '--media-color': color, '--media-radius': radius === undefined ? undefined : `${radius}px` } as CSSProperties;
  const video = poster && <video preload="auto" loop playsInline poster={poster} />;
  return (
    <div className={cx('dtf-media', rounded && 'dtf-media_rounded', bordered && 'dtf-media_bordered', cropped && 'dtf-media_cropped', zoom && 'dtf-media_zoom', loaded && 'dtf-media_loaded', className)} style={style} onClick={onClick}>
      {preview && <div className="dtf-media__preview" style={{ backgroundImage: `url("${preview}")` }} />}
      {video && (player ? <div className="dtf-media__player">{video}<div className="dtf-media__controls" /></div> : video)}
      {!video && (
        <picture>
          {webp && <source srcSet={srcSet(webp)} type="image/webp" />}
          <img ref={img} src={src?.[0]} srcSet={src && srcSet(src)} alt="" loading="eager" onLoad={() => setLoaded(true)} />
        </picture>
      )}
    </div>
  );
}

const blank = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export interface AnimatedImageData {
  still?: string[];
  moving?: string[];
  /** Shows the moving one. */
  playing?: boolean;
  /** Stays a placeholder: the site had not loaded it yet when it was recorded. */
  pending?: boolean;
}
/** A small picture that can move, such as a reaction. */
export function AnimatedImage({ still, moving, pending, playing = false, size = 20 }: AnimatedImageData & { size?: number }) {
  const [ready, setLoaded] = useState(false);
  const loaded = ready && !pending;
  const img = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => { if (img.current?.complete) setLoaded(true); }, []);
  return (
    <picture className={cx('dtf-animated-image', loaded && 'dtf-animated-image_loaded')}>
      {moving && <source srcSet={srcSet(moving)} media={playing ? '(prefers-reduced-motion: no-preference)' : 'not all'} />}
      {still && <source srcSet={srcSet(still)} media="all" />}
      <img ref={img} src={blank} loading="eager" width={size} height={size} onLoad={() => setLoaded(true)} />
    </picture>
  );
}
