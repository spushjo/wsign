import { useEffect, useState } from 'react';
import { Author } from '../author/Author';
import type { AuthorData } from '../author/Author';
import { Button } from '../button/Button';
import { Icon } from '../Icon';
import { useMediaQuery } from '../lib/useMediaQuery';
import { RoundButton } from '../round-button/RoundButton';
import { ScrollArea } from '../scroll-area/ScrollArea';
import './editor.css';

/** The post editor over a page that it locks. It doesn't save anything (SPEC.md section 2). */
export function Editor({ author, onClose }: { author: AuthorData; onClose?: () => void }) {
  const full = useMediaQuery('(min-width: 925px)');
  const [title, setTitle] = useState('');
  useEffect(() => {
    const page = document.documentElement;
    const before = page.style.overflowY;
    page.style.overflowY = 'hidden';
    return () => { page.style.overflowY = before; };
  }, []);
  const topic = (
    <div className="dtf-editor__topic">
      <Author {...author} href={undefined} badges={[]} details={<div className="dtf-editor__topic-name"><span>Без темы</span><Icon name="chevron_down" size={17} /></div>} />
    </div>
  );
  return (
    <div className="dtf-editor-layer">
      <div className="dtf-editor">
        {full && <div className="dtf-editor__controls"><RoundButton icon="maximize" /><RoundButton icon="cross" onClick={onClose} /></div>}
        {full && topic}
        <ScrollArea className="dtf-editor__body">
          <div className="dtf-editor__text">
            <div className="dtf-editor__title" contentEditable suppressContentEditableWarning data-placeholder="Заголовок" onInput={(e) => setTitle(e.currentTarget.textContent ?? '')} />
          </div>
        </ScrollArea>
        <div className="dtf-editor__bar">
          {!full && <div className="dtf-editor__back" onClick={onClose}><Icon name="chevron_left_big" size={24} /></div>}
          {!full && topic}
          <div className="dtf-editor__publish">
            {full ? <Button size="l" type="primary" disabled={!title.trim()}>Опубликовать</Button> : <Button size="m" type="primary" icon="arrow_up" circle disabled={!title.trim()} />}
          </div>
        </div>
      </div>
    </div>
  );
}
