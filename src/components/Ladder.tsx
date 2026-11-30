import { TIERS } from '../lib/format';

const COLORS = ['var(--r0)', 'var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)'];

export default function Ladder({ mark }: { mark?: number }) {
  return (
    <div className="ladder" role="list">
      {TIERS.map((t, i) => (
        <div key={t.name} role="listitem" className={`rung${mark === i ? ' mark' : ''}`}>
          <div className="n" style={{ background: COLORS[i] }}>{i}</div>
          <div className="t">
            <b>{t.label}</b> <span className="mono hint">{t.name}</span>
            <div>{t.body}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
