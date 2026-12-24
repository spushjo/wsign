import { useState } from 'react';
import { Button } from '../button/Button';
import { Drawing } from '../drawing/Drawing';
import type { DrawingName } from '../drawing/Drawing';
import { Field } from '../field/Field';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { AnimatedImage, Media } from '../media/Media';
import type { AnimatedImageData, MediaData } from '../media/Media';
import './content.css';

/** Numbers of a post. */
export const PostStats = ({ stats }: { stats: { value: string; label: string }[] }) => (
  <div>
    <div className="dtf-stats">
      {stats.map(({ value, label }) => <div key={label}><div className="dtf-stats__value">{value}</div><div className="dtf-stats__label">{label}</div></div>)}
    </div>
  </div>
);

export interface PlusFeature { title: string; icon?: IconName; badge?: AnimatedImageData; media?: MediaData; isNew?: boolean }
interface Plan { name: string; profit?: string; monthly: string; full?: string; discounted?: string; action: string }
const plans: Plan[] = [
  { name: '1 год', profit: '–27%', monthly: '108\u00a0₽ в мес', full: '1788\u00a0₽', discounted: '1299\u00a0₽', action: 'Купить за 1299\u00a0₽ в год' },
  { name: '1 месяц', monthly: '149\u00a0₽ в мес', action: 'Купить за 149\u00a0₽ в месяц' },
];

/** The first step: what the subscription gives and what it costs. */
export function PlusLanding({ features, picture = 'plus', onPromocode }: { picture?: DrawingName; features: PlusFeature[]; onPromocode: () => void }) {
  const [chosen, setChosen] = useState(plans[1]);
  return (
    <div className="dtf-plus">
      <div className="dtf-plus__main">
        <div className="dtf-plus__picture"><Drawing name={picture} /></div>
        <div className="dtf-plus__title">Подписка Plus</div>
        <div className="dtf-plus__summary">Поддержка проекта и доступ к{'\u00a0'}дополнительным функциям</div>
        <div className="dtf-plus__plans">
          {plans.map((p) => (
            <div key={p.name} className={cx('dtf-plan', p === chosen && 'dtf-plan_chosen')} onClick={() => setChosen(p)}>
              <div className="dtf-plan__state">
                <div className="dtf-plan__radio"><svg width={11} height={10}><path strokeLinecap="round" strokeWidth={1.5} d="m1 5.5 2.788 3.253a.25.25 0 0 0 .396-.021L9.5 1" /></svg></div>
              </div>
              <div className="dtf-plan__main">
                <div className="dtf-plan__name">{p.name}{p.profit && <div className="dtf-plan__profit">{p.profit}</div>}</div>
                <div>{p.monthly}</div>
                {p.full && <div className="dtf-plan__details"><span className="dtf-plan__full">{p.full}</span>{p.discounted}</div>}
              </div>
            </div>
          ))}
        </div>
        <div className="dtf-plus__promocode"><a href="?modal=plus/promocode" onClick={(e) => { e.preventDefault(); onPromocode(); }}>У меня есть промокод</a></div>
        <div className="dtf-plus__features">
          {features.map((f) => (
            <div key={f.title} className="dtf-plus-feature">
              {f.icon ? <div className="dtf-plus-feature__icon"><Icon name={f.icon} size={22} /></div> : (
                <div className="dtf-plus-feature__media">
                  {f.badge && <div className="dtf-plus-feature__badge"><AnimatedImage {...f.badge} size={22} /></div>}
                  {f.media && <Media {...f.media} />}
                </div>
              )}
              <div>{f.title}{f.isNew && <img className="dtf-plus-feature__new" width={24} height={24} src="/pictures.svg#sprite-new_static-view" loading="eager" />}</div>
            </div>
          ))}
        </div>
        <div className="dtf-plus__note">Нажимая кнопку, вы принимаете <a href="/terms" target="_blank">условия{'\u00a0'}соглашения</a> </div>
      </div>
      <div className="dtf-plus__footer"><Button size="xl" type="primary">{chosen.action}</Button></div>
    </div>
  );
}

/** The second step. */
export function PlusPromocode() {
  const [code, setCode] = useState('');
  return (
    <div className="dtf-promocode">
      <div className="dtf-promocode__header">
        <div className="dtf-promocode__title">Промокод</div>
        <div>Для подписки Plus.</div>
      </div>
      <Field placeholder="Код" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
      <Button size="l" type="primary" disabled={!code.trim()}>Применить</Button>
    </div>
  );
}
