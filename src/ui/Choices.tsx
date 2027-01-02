import { useId } from 'react';

interface Choice<T> {
  value: T;
  label: string;
  /** Explanation, shown while the button is pointed at, tapped or focused with the keyboard. */
  tip?: string;
}

interface Props<T> {
  label: string;
  choices: Choice<T>[];
  isOn: (value: T) => boolean;
  onPick: (value: T) => void;
}

/** A labelled row of buttons that can be switched on: one of them, or several. */
export function Choices<T extends string | number>({ label, choices, isOn, onPick }: Props<T>) {
  const id = useId();
  return (
    <div className="option" role="group" aria-labelledby={id}>
      <span className="option-label" id={id}>
        {label}
      </span>
      <div className="chips">
        {choices.map(({ value, label: text, tip }) => (
          <span key={value} className="tip-host">
            <button
              className={isOn(value) ? 'chip chip-on' : 'chip'}
              aria-pressed={isOn(value)}
              aria-describedby={tip ? `${id}-${value}` : undefined}
              onClick={() => onPick(value)}
            >
              {text}
            </button>
            {tip && (
              <span className="tip" role="tooltip" id={`${id}-${value}`}>
                {tip}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
