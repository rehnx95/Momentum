import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export default function AccountRequiredDialog({ action, onClose, onAuthenticate }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const buttons = () =>
      dialog?.querySelectorAll('button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])');
    dialog?.querySelector("[data-initial-focus]")?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = buttons();
      if (!focusable?.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  return (
    <div
      className="app-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-required-title"
        aria-describedby="account-required-message"
        className="app-dialog relative"
        tabIndex={-1}
      >
        <button
          type="button"
          className="absolute right-4 top-4 text-muted hover:text-text"
          aria-label="Close sign-in prompt"
          onClick={onClose}
        >
          <X size={18} />
        </button>
        <h2 id="account-required-title">Continue with Momentum</h2>
        <p id="account-required-message">
          Sign in or create an account to {action}. Guest progress stays saved in this browser.
        </p>
        <div className="app-dialog-actions">
          <button
            type="button"
            className="app-dialog-cancel"
            data-initial-focus
            onClick={() => onAuthenticate("sign-in")}
          >
            Sign in
          </button>
          <button
            type="button"
            className="app-dialog-confirm"
            onClick={() => onAuthenticate("sign-up")}
          >
            Create account
          </button>
        </div>
      </section>
    </div>
  );
}
