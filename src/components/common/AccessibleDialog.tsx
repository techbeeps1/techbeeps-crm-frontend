import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CloseIcon from '@mui/icons-material/Close';
import { DirtyConfirmDialog } from './DirtyConfirmDialog';

export interface AccessibleDialogProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  isDirty?: boolean;
  dirtyTitle?: string;
  dirtyMessage?: string;
  maxWidthClass?: string;
  closeLabel?: string;
  hideCloseButton?: boolean;
  className?: string;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Accessible modal dialog with focus trap, Escape key handling,
 * focus restoration, ARIA attributes, and optional dirty-form discard guard.
 */
export const AccessibleDialog: React.FC<AccessibleDialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  isDirty = false,
  dirtyTitle,
  dirtyMessage,
  maxWidthClass = 'max-w-lg',
  closeLabel = 'Close dialog',
  hideCloseButton = false,
  className = '',
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const attemptClose = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!open) {
      setConfirmDiscardOpen(false);
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        root.focus();
      }
    };

    const raf = requestAnimationFrame(focusFirst);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (confirmDiscardOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        attemptClose();
        return;
      }

      if (e.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) return;
        const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null || el === document.activeElement
        );
        if (focusables.length === 0) {
          e.preventDefault();
          root.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !root.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !root.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [open, isDirty, confirmDiscardOpen]);

  if (!open) return null;

  return createPortal(
    <>
      <div
        role="presentation"
        className="fixed inset-0 z-999 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            attemptClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
          className={`relative w-full ${maxWidthClass} rounded-2xl bg-white dark:bg-boxdark border border-slate-200 dark:border-strokedark shadow-2xl text-slate-800 dark:text-white focus:outline-none ${className}`}
        >
          {(title || !hideCloseButton) && (
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 dark:border-strokedark">
              <div>
                {title && (
                  <h2 id={titleId} className="text-lg font-bold text-slate-900 dark:text-white">
                    {title}
                  </h2>
                )}
                {description && (
                  <p id={descriptionId} className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {description}
                  </p>
                )}
              </div>
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={attemptClose}
                  aria-label={closeLabel}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <CloseIcon fontSize="small" />
                </button>
              )}
            </div>
          )}
          <div className="p-6">{children}</div>
        </div>
      </div>

      <DirtyConfirmDialog
        open={confirmDiscardOpen}
        title={dirtyTitle}
        message={dirtyMessage}
        onContinueEditing={() => setConfirmDiscardOpen(false)}
        onDiscardChanges={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
      />
    </>,
    document.body
  );
};

export default AccessibleDialog;
