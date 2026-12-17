export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count: number;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
}

// The status filter above the contacts table: All, Lead, Qualified, Customer, each with its count.
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          className={value === option.value ? 'segment is-on' : 'segment'}
          onClick={() => onChange(option.value)}
        >
          {option.label} <span className="num">{option.count}</span>
        </button>
      ))}
    </div>
  );
}
