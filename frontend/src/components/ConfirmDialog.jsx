import { useEffect } from 'react'

export default function ConfirmDialog({ 
  title, 
  message, 
  confirmText = 'Confirm', 
  cancelText = 'Cancel',
  onConfirm, 
  onCancel,
  danger = false 
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [])

  return (
    <>
      <style>{`
        .confirm-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          padding: 20px;
        }
        .confirm-modal {
          background: #f5f0e8;
          border: 4px solid #111;
          border-radius: 20px;
          box-shadow: 8px 8px 0 #111;
          padding: 32px;
          max-width: 450px;
          width: 100%;
          animation: confirmPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes confirmPop {
          from { transform: scale(0.8); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .confirm-title {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1.5rem;
          color: #111;
          margin: 0 0 16px 0;
          text-align: center;
        }
        .confirm-title.danger {
          color: #FF6B6B;
        }
        .confirm-message {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          color: #555;
          margin: 0 0 24px 0;
          line-height: 1.6;
          white-space: pre-line;
        }
        .confirm-buttons {
          display: flex;
          gap: 12px;
        }
        .confirm-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.95rem;
          padding: 12px 24px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          box-shadow: 4px 4px 0 #111;
          flex: 1;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        .confirm-btn:hover {
          transform: translateY(-2px);
          box-shadow: 6px 6px 0 #111;
        }
        .confirm-btn-cancel {
          background: #fff;
          color: #111;
        }
        .confirm-btn-cancel:hover {
          background: #f5f0e8;
        }
        .confirm-btn-confirm {
          background: #FFD93D;
          color: #111;
        }
        .confirm-btn-confirm.danger {
          background: #FF6B6B;
          color: #fff;
        }
      `}</style>

      <div className="confirm-overlay">
        <div className="confirm-modal">
          <h2 className={`confirm-title ${danger ? 'danger' : ''}`}>
            {title}
          </h2>
          <p className="confirm-message">{message}</p>
          <div className="confirm-buttons">
            <button 
              className="confirm-btn confirm-btn-cancel" 
              onClick={onCancel}
            >
              {cancelText}
            </button>
            <button 
              className={`confirm-btn confirm-btn-confirm ${danger ? 'danger' : ''}`}
              onClick={onConfirm}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
