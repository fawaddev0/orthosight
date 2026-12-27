import { useEffect, useRef } from "react";
import type { ShoulderLocale } from "./shoulder-copy";
type Props = {
  discard: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  locale?: ShoulderLocale;
};
export function ConfirmationDialog({ discard, onCancel, onConfirm, locale = "en" }: Props) {
  const urdu = locale === "ur";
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
      <div className="section" lang={urdu ? "ur" : undefined} dir={urdu ? "rtl" : undefined}>
        <h2 id="confirmation-title" className="label">
          {urdu ? (discard ? "محفوظ جانچ حذف کریں؟" : "جانچ دوبارہ شروع کریں؟") : discard ? "Discard saved assessment?" : "Start over?"}
        </h2>
        <p id="confirmation-description" className="body">
          {discard
            ? urdu ? "محفوظ جانچ مستقل طور پر حذف ہو جائے گی۔" : "The unreadable assessment will be permanently removed."
            : urdu ? "آپ کی موجودہ جانچ ختم ہو جائے گی۔" : "Your current assessment will be discarded."}
        </p>
        <div className="actions">
          <button className="assessment-button" autoFocus onClick={onCancel}>
            {urdu ? "منسوخ کریں" : "Cancel"}
          </button>
          <button className="assessment-button primary" onClick={onConfirm}>
            {urdu ? (discard ? "حذف کر کے نئی جانچ شروع کریں" : "دوبارہ شروع کریں") : discard ? "Discard and start new" : "Start over"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
