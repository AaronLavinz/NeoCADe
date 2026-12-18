import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';

const PALETTE_PRESETS: readonly string[] = [
  '#111827',
  '#DC2626',
  '#B45309',
  '#15803D',
  '#2563EB',
  '#7C3AED',
  '#EAB308',
  '#64748B',
];

export function AnnotationPropertiesModal() {
  const { t } = useTranslation();
  const editingId = useUiStore((s) => s.editingAnnotationId);
  const pendingTextPos = useUiStore((s) => s.pendingTextPosition);
  const activeColor = useUiStore((s) => s.activeColor);
  const setEditingId = useUiStore((s) => s.setEditingAnnotationId);
  const setPendingTextPosition = useUiStore((s) => s.setPendingTextPosition);
  const setSelectedIds = useUiStore((s) => s.setSelectedIds);
  const setActiveTool = useUiStore((s) => s.setActiveTool);

  const sheet = useDocumentStore(
    (s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]
  );
  const addAnnotation = useDocumentStore((s) => s.addAnnotation);
  const updateAnnotation = useDocumentStore((s) => s.updateAnnotation);

  const existing =
    editingId && sheet
      ? sheet.annotations.find((a) => a.id === editingId) ?? null
      : null;

  const isCreatingText = !existing && pendingTextPos !== null;
  const isOpen = Boolean(existing || isCreatingText);

  const [text, setText] = useState('');
  const [fontSize, setFontSize] = useState('12');
  const [color, setColor] = useState('#111827');
  const [strokeColor, setStrokeColor] = useState('#111827');
  const [strokeWidth, setStrokeWidth] = useState<number>(1);
  const [dashed, setDashed] = useState(false);
  const [hasFill, setHasFill] = useState(false);
  const [fillColor, setFillColor] = useState('#2563EB');

  useEffect(() => {
    if (existing) {
      if (existing.kind === 'text') {
        setText(existing.text);
        setFontSize(String(existing.fontSize));
        setColor(existing.color);
      } else {
        setStrokeColor(existing.strokeColor);
        setStrokeWidth(existing.strokeWidth);
        setDashed(existing.dashed);
        setHasFill(existing.fillColor !== null);
        setFillColor(existing.fillColor ?? activeColor);
      }
      return;
    }
    if (pendingTextPos) {
      setText('');
      setFontSize('12');
      setColor(activeColor);
    }
  }, [activeColor, existing, pendingTextPos]);

  const closeModal = () => {
    setEditingId(null);
    setPendingTextPosition(null);
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setEditingId(null);
        setPendingTextPosition(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setEditingId, setPendingTextPosition]);

  if (!isOpen) {
    return null;
  }

  const isTextMode = isCreatingText || existing?.kind === 'text';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isCreatingText && pendingTextPos) {
      const trimmed = text.trim();
      if (!trimmed) {
        closeModal();
        return;
      }
      const parsedSize = Number.parseFloat(fontSize);
      const size = Number.isFinite(parsedSize)
        ? Math.min(48, Math.max(8, Math.round(parsedSize)))
        : 12;
      const created = addAnnotation({
        kind: 'text',
        x: pendingTextPos.x,
        y: pendingTextPos.y,
        text: trimmed.slice(0, 1000),
        fontSize: size,
        color,
      });
      setSelectedIds([created.id]);
      setActiveTool({ kind: 'pan' });
      closeModal();
      return;
    }

    if (existing?.kind === 'text') {
      const parsedSize = Number.parseFloat(fontSize);
      const size = Number.isFinite(parsedSize)
        ? Math.min(48, Math.max(8, Math.round(parsedSize)))
        : existing.fontSize;
      updateAnnotation(existing.id, {
        text: text.trim().slice(0, 1000) || existing.text,
        fontSize: size,
        color,
      });
      closeModal();
      return;
    }

    if (existing?.kind === 'shape') {
      updateAnnotation(existing.id, {
        strokeColor,
        strokeWidth: Math.min(8, Math.max(1, strokeWidth)),
        dashed,
        fillColor: existing.shape === 'line' ? null : hasFill ? fillColor : null,
      });
      closeModal();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          closeModal();
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold">
            {isCreatingText
              ? t('modals.annotationProps.newTextHeading')
              : isTextMode
                ? t('modals.annotationProps.editTextHeading')
                : t('modals.annotationProps.editShapeHeading')}
          </h2>
          <button
            type="button"
            onClick={closeModal}
            className="rounded px-1.5 text-sm text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4 text-xs">
          {isTextMode ? (
            <>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-zinc-700">
                  {t('modals.annotationProps.textContent')}
                </span>
                <textarea
                  autoFocus
                  rows={3}
                  maxLength={1000}
                  value={text}
                  placeholder={t('modals.annotationProps.textPlaceholder')}
                  onChange={(e) => setText(e.target.value)}
                  className="rounded border border-zinc-300 px-2 py-1.5 font-sans text-sm focus:border-amber-600 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-zinc-700">
                    {t('modals.annotationProps.fontSize')}
                  </span>
                  <input
                    type="number"
                    min={8}
                    max={48}
                    value={fontSize}
                    onChange={(e) => setFontSize(e.target.value)}
                    className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1">
                  <span className="font-medium text-zinc-700">
                    {t('modals.annotationProps.color')}
                  </span>
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {PALETTE_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColor(hex)}
                        className={`h-5 w-5 rounded-xs border ${
                          color === hex
                            ? 'scale-110 border-zinc-900 ring-1 ring-amber-600'
                            : 'border-zinc-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <span className="font-medium text-zinc-700">
                  {t('modals.annotationProps.strokeColor')}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PALETTE_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setStrokeColor(hex)}
                      className={`h-5 w-5 rounded-xs border ${
                        strokeColor === hex
                          ? 'scale-110 border-zinc-900 ring-1 ring-amber-600'
                          : 'border-zinc-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-zinc-700">
                    {t('modals.annotationProps.strokeWidth')}
                  </span>
                  <select
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number.parseInt(e.target.value, 10))}
                    className="rounded border border-zinc-300 bg-white px-2 py-1.5 focus:border-amber-600 focus:outline-none"
                  >
                    <option value={1}>1 px</option>
                    <option value={2}>2 px</option>
                    <option value={3}>3 px</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 self-end pb-1.5">
                  <input
                    type="checkbox"
                    checked={dashed}
                    onChange={(e) => setDashed(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                  <span className="font-medium text-zinc-700">
                    {t('modals.annotationProps.dashed')}
                  </span>
                </label>
              </div>

              {existing?.kind === 'shape' && existing.shape !== 'line' && (
                <div className="flex flex-col gap-2 rounded border border-zinc-200 bg-zinc-50 p-2.5">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={hasFill}
                      onChange={(e) => setHasFill(e.target.checked)}
                      className="h-3.5 w-3.5 accent-amber-700"
                    />
                    <span className="font-medium text-zinc-700">
                      {t('modals.annotationProps.enableFill')}
                    </span>
                  </label>
                  {hasFill && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PALETTE_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setFillColor(hex)}
                          className={`h-5 w-5 rounded-xs border ${
                            fillColor === hex
                              ? 'scale-110 border-zinc-900 ring-1 ring-amber-600'
                              : 'border-zinc-300'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs">
          <button
            type="button"
            onClick={closeModal}
            className="rounded border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            {t('modals.annotationProps.cancel')}
          </button>
          <button
            type="submit"
            className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.annotationProps.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
