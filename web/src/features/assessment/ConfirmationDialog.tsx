import { useEffect, useRef } from "react";
type Props = {
  discard: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};
export function ConfirmationDialog({ discard, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    const current = dialog.current;
    current?.showModal();
    return () => {
      current?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="confirmation"
      aria-labelledby="confirmation-title"
      aria-describedby="confirmation-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="section">
        <h2 id="confirmation-title" className="label">
          {discard ? "Discard saved assessment?" : "Start over?"}
        </h2>
        <p id="confirmation-description" className="body">
          {discard
            ? "The unreadable assessment will be permanently removed."
            : "Your current assessment will be discarded."}
        </p>
        <div className="actions">
          <button className="assessment-button" autoFocus onClick={onCancel}>
            Cancel
          </button>
          <button className="assessment-button primary" onClick={onConfirm}>
            {discard ? "Discard and start new" : "Start over"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
