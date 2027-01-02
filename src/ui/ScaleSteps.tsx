import { scaleSteps, type Scale } from '../music/theory';

const GAP = 46;
const FIRST = 18;
const BASE = 34;

const STEP_LABELS: Record<number, string> = { 1: '½', 2: '1', 3: '1½' };
const STEP_WORDS: Record<number, string> = { 1: 'half step', 2: 'whole step', 3: 'one and a half steps' };

/** The scale as a row of degrees with the note under each and the step to the next one as an arc above. */
export function ScaleSteps({ scale }: { scale: Scale }) {
  const steps = scaleSteps(scale);
  const [root] = scale.notes;
  const stops = [...scale.notes.map((n) => ({ degree: n.degree, name: n.name })), { degree: '1/8', name: root.name }];
  const x = (i: number) => FIRST + i * GAP;
  const width = 2 * FIRST + steps.length * GAP;
  const spoken = stops.map((s, i) => `${i === steps.length ? '8' : s.degree} ${s.name}${i < steps.length ? `, ${STEP_WORDS[steps[i]]}` : ''}`).join(', ');
  return (
    <svg className="steps" viewBox={`0 0 ${width} 78`} style={{ width }} role="img" aria-label={`${scale.name}: ${spoken}`}>
      {steps.map((semis, i) => (
        <g key={i}>
          <path d={`M${x(i) + 3} ${BASE}A${GAP / 2 - 3} 17 0 0 1 ${x(i + 1) - 3} ${BASE}`} className="steps-arc" />
          <text x={x(i) + GAP / 2} y={12} className="steps-size">
            {STEP_LABELS[semis]}
          </text>
        </g>
      ))}
      {stops.map((s, i) => {
        const isRoot = i === 0 || i === steps.length;
        return (
          <g key={i}>
            {isRoot && <circle cx={x(i)} cy={49} r={13} className="steps-root" />}
            <text x={x(i)} y={54} className={isRoot ? 'steps-degree steps-degree-root' : 'steps-degree'}>
              {s.degree}
            </text>
            <text x={x(i)} y={74} className="steps-name">
              {s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
