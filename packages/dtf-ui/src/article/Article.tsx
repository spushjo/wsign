import { Author } from '../author/Author';
import { Block, PostHeader, PostTitle } from '../post-card/PostCard';
import type { PostData } from '../post-card/PostCard';
import { FooterButton } from '../post-card/FooterButton';
import { ReactionRow } from '../reaction-item/ReactionItem';
import './article.css';

/** A whole post on its own page. Its buttons float over the bottom of the screen while it is being read. */
export const Article = ({ post, onSubscribe }: { post: PostData; onSubscribe?: () => void }) => (
  <div className="dtf-post dtf-island dtf-article">
    <PostHeader words post={post} onSubscribe={onSubscribe} />
    <div className="dtf-post__body">
      <PostTitle post={post} heading />
      <article className="dtf-post__blocks">{post.blocks.map((b, i) => <Block key={i} block={b} />)}</article>
    </div>
    {post.reactions && <div className="dtf-post__reactions"><ReactionRow expanded reactions={post.reactions} /></div>}
    <div className="dtf-article__floating">
      <div className="dtf-post-footer dtf-post-footer_floating">
        <FooterButton icon="reaction_like" label={post.likes} />
        <a className="dtf-post-footer__item" href="#comments"><FooterButton icon="comment" label={post.comments} /></a>
        <div className="dtf-post-footer__item dtf-post-footer__share"><FooterButton icon="reply" /></div>
      </div>
    </div>
  </div>
);

/** Another post shown inside an article. */
export const PostEmbed = ({ post }: { post: PostData }) => (
  <div className="dtf-post dtf-post-embed" data-component="post-card">
    <div className="dtf-post__header"><Author {...post.author} /></div>
    <div className="dtf-post__body">
      <PostTitle post={post}><span>{post.title}{post.editorial && ` ${post.editorial}`}</span></PostTitle>
      <article className="dtf-post__blocks">{post.blocks.map((b, i) => <Block key={i} block={b} />)}</article>
    </div>
    <a className="dtf-post-embed__link" href={post.href} />
  </div>
);
