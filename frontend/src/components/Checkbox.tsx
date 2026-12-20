import * as RadixCheckbox from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';

interface CheckboxProps {
  id?: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

// Radix Checkbox. The label is for screen readers when the checkbox sits beside its own text.
export function Checkbox({ id, label, checked, onCheckedChange }: CheckboxProps) {
  return (
    <RadixCheckbox.Root
      id={id}
      className="checkbox"
      aria-label={label}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
    >
      <RadixCheckbox.Indicator className="checkbox-indicator">
        <Check size={14} aria-hidden="true" />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );
}
