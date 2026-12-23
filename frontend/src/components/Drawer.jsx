import { useEffect, useId, useRef } from 'react'

function Drawer({ isOpen, title, onClose, children }) {
  const dialogRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  return (
    <dialog ref={dialogRef} className="drawer" aria-labelledby={titleId} onClose={onClose}>
      <div className="drawer__header">
        <h2 id={titleId} className="drawer__title">{title}</h2>
        <button type="button" className="drawer__close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="drawer__body">{children}</div>
    </dialog>
  )
}

export default Drawer