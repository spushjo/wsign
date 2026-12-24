import { cx } from '../lib/cx';
import { SkeletonBar } from '../skeleton/Skeleton';
import './ad-slot.css';

/** Stands in the place of an advertisement: in the right column (`aside`), or over a phone's feed. */
export const AdSkeleton = ({ aside }: { aside?: boolean }) => (
  <div className={cx('dtf-ad-skeleton', aside && 'dtf-ad-skeleton_aside')}>
    <div className="dtf-ad-skeleton__pulse">
      <SkeletonBar className="dtf-ad-skeleton__picture" />
      <div className="dtf-ad-skeleton__text"><SkeletonBar width={350} /><SkeletonBar width={200} /></div>
      <SkeletonBar className="dtf-ad-skeleton__button" />
    </div>
  </div>
);
