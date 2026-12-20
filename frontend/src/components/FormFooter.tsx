// Cancel and submit at the foot of a dialog form. Cancel closes without saving (spec 2.4).
export function FormFooter({
  onCancel,
  submitLabel,
  pending,
}: {
  onCancel: () => void;
  submitLabel: string;
  pending: boolean;
}) {
  return (
    <div className="dialog-footer">
      <button type="button" className="btn-text" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn" disabled={pending}>
        {submitLabel}
      </button>
    </div>
  );
}
