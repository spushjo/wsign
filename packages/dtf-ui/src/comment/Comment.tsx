import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Author } from '../author/Author';
import type { AuthorData } from '../author/Author';
import { Icon } from '../Icon';
import { IconButton } from '../icon-button/IconButton';
import { cx } from '../lib/cx';
import { LinkButton } from '../link-button/LinkButton';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { ReactionRow } from '../reaction-item/ReactionItem';
import type { ReactionData } from '../reaction-item/ReactionItem';
import { Rich } from '../rich/Rich';
import type { RichNode } from '../rich/Rich';
import './comment.css';

export interface CommentData {
  /** Depth in the tree. 0 answers the post itself. */
  level: number;
  /** The line to the parent: it goes on to the next answer, or ends here. */
  branch?: { visible?: boolean; short?: boolean };
  highlighted?: boolean;
  /** Text shown instead of a removed comment. */
  removed?: string;
  /** Only a button that opens more answers. */
  expander?: string;
  author?: AuthorData;
  text?: RichNode[];
  media?: MediaData[];
  reactions?: ReactionData[];
  /** Label of the button that opens and closes the answers. */
  replies?: string;
}
export interface CommentProps {
  comment: CommentData;
  style?: CSSProperties;
  onExpand?: () => void;
  /** A click on the line closes the branch. */
  onBranch?: () => void;
  onReply?: () => void;
}

export function Comment({ comment: c, style, onExpand, onBranch, onReply }: CommentProps) {
  return (
    <div className={cx('dtf-comment', c.level === 0 && 'dtf-comment_root', c.highlighted && 'dtf-comment_highlighted')} style={{ '--level': c.level, ...style } as CSSProperties} data-component="comment">
      <div className="dtf-comment__side">
        <div className="dtf-comment__side">
          {c.branch && <div className={cx('dtf-comment__branch', c.branch.visible && 'dtf-comment__branch_visible', c.branch.short && 'dtf-comment__branch_short')} onClick={onBranch}><div className="dtf-comment__arc" /></div>}
        </div>
      </div>
      <div className="dtf-comment__content">
        {c.expander ? <div className="dtf-comment__expander"><LinkButton size="small" onClick={onExpand}>{c.expander}</LinkButton></div> : (
          <>
            {c.removed && <div className="dtf-comment__removed"><div className="dtf-comment__stub"><Icon name="ban" size={22} /></div><div><p>{c.removed}</p></div></div>}
            {c.author && <Author {...c.author} />}
            {c.text && <div className="dtf-comment__text"><Rich nodes={c.text} /></div>}
            {c.media && <div className="dtf-comment__media">{c.media.map((m, i) => <Media key={i} {...m} />)}</div>}
            {c.reactions && <ReactionRow className="dtf-comment__reactions" reactions={c.reactions} />}
            <div className="dtf-comment__footer">
              {c.replies && <LinkButton size="small" className="dtf-comment__replies" onClick={onExpand}>{c.replies}</LinkButton>}
              <a className="dtf-comment__reply" href={c.author?.timeHref ?? '#'} onClick={(e) => { if (onReply) { e.preventDefault(); onReply(); } }}>Ответить</a>
              <div className="dtf-comment__etc"><IconButton icon="dots" iconSize={16} /></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const words = (n: number) => { const t = n % 100; const o = n % 10; return t > 10 && t < 20 ? 'ответов' : o === 1 ? 'ответ' : o > 1 && o < 5 ? 'ответа' : 'ответов'; };
const CLOSE = 'Свернуть';

/** Comments with their answers after them. The button under a comment and the line beside its answers open and close them. */
export function CommentTree({ comments }: { comments: CommentData[] }) {
  const end = (i: number) => { let e = i + 1; while (e < comments.length && comments[e].level > comments[i].level) e += 1; return e; };
  const [folded, setFolded] = useState(() => new Set(comments.flatMap((c, i) => (c.replies && c.replies !== CLOSE ? [i] : []))));
  const toggle = (i: number) => { if (end(i) === i + 1) return; const next = new Set(folded); if (!next.delete(i)) next.add(i); setFolded(next); };
  const parent = (i: number) => { let p = i - 1; while (p >= 0 && comments[p].level >= comments[i].level) p -= 1; return p; };
  const shown: ReactNode[] = [];
  for (let i = 0; i < comments.length; i = folded.has(i) ? end(i) : i + 1) {
    const c = comments[i];
    const answers = end(i) - i - 1;
    const replies = answers ? (folded.has(i) ? (c.replies !== CLOSE && c.replies) || `${answers} ${words(answers)}` : CLOSE) : c.replies;
    shown.push(<Comment key={i} comment={{ ...c, replies }} onExpand={() => toggle(i)} onBranch={() => toggle(parent(i))} />);
  }
  return <div>{shown}</div>;
}
