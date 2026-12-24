import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Icon, iconNames, layout, raw, theme } from '..';
import './foundations.css';

const meta: Meta = { title: 'foundations' };
export default meta;

/** How a token looks: shadows and filters are left as text. */
function swatch(name: string): CSSProperties | null {
  if (/shadow|filter|opacity|size|display/.test(name)) return null;
  return { background: `var(--${name})` };
}

const Swatch = ({ name }: { name: string }) => {
  const style = swatch(name);
  return <td>{style && <div className="foundations__swatch" style={style} />}</td>;
};

const faces = ['normal', 'italic'].flatMap((fontStyle) => [400, 500, 700].map((fontWeight) => ({ fontStyle, fontWeight })));

export const tokens: StoryObj = {
  render: () => (
    <div className="foundations">
      <h2>Raw values</h2>
      <table>
        <tbody>
          {Object.entries(raw).map(([name, value]) => (
            <tr key={name}><Swatch name={name} /><th>{name}</th><td>{value}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>Theme tokens</h2>
      <table>
        <thead><tr><th /><th>Token</th><th>Light</th><th>Dark</th></tr></thead>
        <tbody>
          {Object.entries(theme).map(([name, value]) => (
            <tr key={name}><Swatch name={name} /><th>{name}</th><td>{value.light}</td><td>{value.dark}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>Layout tokens</h2>
      <table>
        <thead><tr><th>Token</th><th>390</th><th>768</th><th>1440</th></tr></thead>
        <tbody>
          {Object.entries(layout).map(([name, value]) => (
            <tr key={name}><th>{name}</th><td>{value[390]}</td><td>{value[768]}</td><td>{value[1440]}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>Roboto</h2>
      {faces.map((style) => (
        <div key={`${style.fontStyle}${style.fontWeight}`} style={style}>Съешь ещё этих мягких французских булок, Roboto {style.fontWeight} {style.fontStyle}</div>
      ))}
      <h2>Icons</h2>
      <ul className="foundations__icons">
        {iconNames.map((name) => (
          <li key={name}><Icon name={name} size={24} />{name}</li>
        ))}
      </ul>
    </div>
  ),
};
