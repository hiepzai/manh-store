import { useEffect, useRef } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

interface NotificationProps {
  notice: { message: string; error?: boolean } | null;
  onClose: () => void;
}

export function Notification({ notice, onClose }: NotificationProps) {
  const toast = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notice || notice.error) return;

    let timeout: number;
    function expire() {
      if (toast.current?.matches(':hover, :focus-within')) timeout = window.setTimeout(expire, 4000);
      else onClose();
    }
    timeout = window.setTimeout(expire, 4000);
    return () => window.clearTimeout(timeout);
  }, [notice, onClose]);

  return (
    <div className="notification-region">
      <span className="sr-only" role="status" aria-atomic="true">{notice && !notice.error ? notice.message : ''}</span>
      <span className="sr-only" role="alert" aria-atomic="true">{notice?.error ? notice.message : ''}</span>
      {notice && (
        <div className={`notification${notice.error ? ' notification--error' : ''}`} ref={toast}>
          <span className="notification-icon">
            {notice.error ? <CircleAlert size={20} aria-hidden="true" /> : <CircleCheck size={20} aria-hidden="true" />}
          </span>
          <span aria-hidden="true">{notice.message}</span>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Đóng thông báo"><X size={17} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
