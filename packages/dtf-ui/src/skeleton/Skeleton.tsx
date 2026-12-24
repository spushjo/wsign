import type { CSSProperties } from 'react';
import { cx } from '../lib/cx';
import './skeleton.css';

export function SkeletonBar({ width, style, className }: { width?: number | string; style?: CSSProperties; className?: string }) {
  return <div className={cx('dtf-skeleton-bar', className)} style={{ width, ...style }} data-component="skeleton" />;
}
export function SkeletonCircle({ size = 28 }: { size?: number }) {
  return <div className="dtf-skeleton-circle" style={{ width: size, height: size }} data-component="skeleton" />;
}
const Block = ({ widths }: { widths: string[] }) => <div className="dtf-skeleton-content__block">{widths.map((w, i) => <SkeletonBar key={i} width={w} />)}</div>;

/** Stands in for a post while it loads. */
export function SkeletonContent({ style }: { style?: CSSProperties }) {
  return (
    <div className="dtf-skeleton-content dtf-island" style={style} data-component="skeleton">
      <div className="dtf-skeleton-content__pulse">
        <div className="dtf-skeleton-content__header">
          <SkeletonCircle size={40} />
          <div className="dtf-skeleton-content__author">
            <div>
              <SkeletonBar width={99} />
              <SkeletonBar width={123} />
            </div>
            <SkeletonBar width={27} />
          </div>
        </div>
        <div>
          <Block widths={['90%', '77%']} />
          <Block widths={['56%', '75%', '90%', '70%', '20%']} />
        </div>
      </div>
    </div>
  );
}
