import { Author } from '../author/Author';
import type { AuthorData } from '../author/Author';
import { AnimatedImage } from '../media/Media';
import type { AnimatedImageData } from '../media/Media';
import { Rich } from '../rich/Rich';
import type { RichNode } from '../rich/Rich';
import './popular-comments.css';

export interface PopularComment { author: AuthorData; text: RichNode[]; reactions: AnimatedImageData[]; count: string }

/** The widget in the right column. */
export const PopularComments = ({ comments }: { comments: PopularComment[] }) => (
  <div className="dtf-popular dtf-island">
    <div className="dtf-popular__title">Популярные комментарии</div>
    {comments.map((c) => (
      <div key={c.author.href} className="dtf-popular__item">
        <Author {...c.author} />
        <a href={c.author.post?.href}>
          <div className="dtf-popular__text"><Rich nodes={c.text} /></div>
          <div className="dtf-popular__reactions">
            {c.reactions.map((r, i) => <AnimatedImage key={i} {...r} size={18} />)}
            <span>{c.count}</span>
          </div>
        </a>
      </div>
    ))}
  </div>
);
