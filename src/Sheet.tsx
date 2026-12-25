import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

export function useSheet() {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    const restore = () => requestAnimationFrame(() => opener.current?.focus())
    node.addEventListener('close', restore)
    return () => node.removeEventListener('close', restore)
  }, [])
  return {
    dialog,
    open: (from?: HTMLElement | null) => {
      opener.current = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
      const node = dialog.current
      node?.showModal()
      node?.querySelector<HTMLElement>('.sheetCard')?.focus({ preventScroll: true })
    },
    close: () => {
      dialog.current?.close()
      requestAnimationFrame(() => opener.current?.focus())
    },
  }
}

export function Sheet({ dialog, label, title, cancel = '取消', ok, onOk, onClose, wide, children }: {
  dialog: RefObject<HTMLDialogElement | null>
  label: string
  title: string
  cancel?: string
  ok?: string
  onOk?: () => void
  onClose: () => void
  wide?: boolean
  children: ReactNode
}) {
  return createPortal(<dialog ref={dialog} className="sheet" aria-label={label}
    onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => { if (e.target === dialog.current) onClose() }}>
    <div className={`sheetCard${wide ? ' wide' : ''}`} tabIndex={-1}>
      <i className="sheetHandle" />
      <div className="sheetHead">
        <button type="button" className="sheetCancel" onClick={onClose}>{cancel}</button>
        <strong>{title}</strong>
        {ok ? <button type="button" className="sheetOk" onClick={() => { onOk?.(); onClose() }}>{ok}</button> : <span />}
      </div>
      {children}
    </div>
  </dialog>, document.body)
}
