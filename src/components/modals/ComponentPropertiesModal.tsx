import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';
import { getCatalogEntry } from '../../catalog/registry';
import type { Rotation } from '../../model/types';

const ROTATION_OPTIONS: readonly Rotation[] = [0, 90, 180, 270];
const LAMP_COLOR_OPTIONS = ['green', 'red', 'amber', 'blue', 'white'] as const;

export function ComponentPropertiesModal() {
  const { t } = useTranslation();
  const editingId = useUiStore((s) => s.editingComponentId);
  const setEditingId = useUiStore((s) => s.setEditingComponentId);
  const sheet = useDocumentStore(
    (s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]
  );
  const updateComponent = useDocumentStore((s) => s.updateComponent);

  const component =
    editingId && sheet
      ? sheet.components.find((c) => c.id === editingId) ?? null
      : null;

  const [tag, setTag] = useState('');
  const [rotation, setRotation] = useState<Rotation>(0);
  const [mirrorX, setMirrorX] = useState(false);
  const [delaySec, setDelaySec] = useState('5');
  const [offDelaySec, setOffDelaySec] = useState('5');
  const [countPreset, setCountPreset] = useState('3');
  const [rampSec, setRampSec] = useState('3');
  const [freqHz, setFreqHz] = useState('50');
  const [lampColor, setLampColor] = useState<string>('green');
  const [limitStartTag, setLimitStartTag] = useState('');
  const [limitEndTag, setLimitEndTag] = useState('');

  useEffect(() => {
    if (component) {
      setTag(component.tag);
      setRotation(component.rotation);
      setMirrorX(component.mirrorX);
      const rawDelay = component.props['delaySec'];
      const defaultDelay =
        component.type === 'coil_flasher' ||
        component.type === 'coil_pulse_generator' ||
        component.type === 'coil_time_switch'
          ? '1'
          : component.type === 'linear_actuator'
            ? '3'
            : '5';
      setDelaySec(typeof rawDelay === 'number' ? String(rawDelay) : defaultDelay);
      const rawOffDelay = component.props['offDelaySec'];
      setOffDelaySec(
        typeof rawOffDelay === 'number'
          ? String(rawOffDelay)
          : typeof rawDelay === 'number'
            ? String(rawDelay)
            : defaultDelay
      );
      const rawCount = component.props['countPreset'];
      setCountPreset(typeof rawCount === 'number' ? String(rawCount) : '3');
      const rawRamp = component.props['rampSec'];
      setRampSec(typeof rawRamp === 'number' ? String(rawRamp) : '3');
      const rawFreq = component.props['freqHz'];
      setFreqHz(typeof rawFreq === 'number' ? String(rawFreq) : '50');
      const rawColor = component.props['color'];
      setLampColor(
        typeof rawColor === 'string'
          ? rawColor
          : component.type === 'pilot_lamp_flasher'
            ? 'amber'
            : 'green'
      );
      const rawStart = component.props['limitStartTag'];
      setLimitStartTag(typeof rawStart === 'string' ? rawStart : '');
      const rawEnd = component.props['limitEndTag'];
      setLimitEndTag(typeof rawEnd === 'string' ? rawEnd : '');
    }
  }, [component]);

  useEffect(() => {
    if (!component) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setEditingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [component, setEditingId]);

  if (!component) {
    return null;
  }

  const catalogEntry = getCatalogEntry(component.type);
  const role = catalogEntry?.spec.role;

  const isTimer =
    component.type === 'coil_ton' ||
    component.type === 'coil_tof' ||
    component.type === 'coil_ton_tof' ||
    component.type === 'coil_flasher' ||
    component.type === 'coil_pulse_generator' ||
    component.type === 'coil_time_switch' ||
    component.type === 'linear_actuator';
  const hasOffDelay =
    component.type === 'coil_ton_tof' || component.type === 'coil_time_switch';
  const isCounter = component.type === 'coil_pulse_counter';
  const isDrive = role?.kind === 'power_drive';
  const isVfd =
    component.type === 'vfd_3p' ||
    component.type === 'vfd_ctrl_ac' ||
    component.type === 'vfd_power_1ph' ||
    component.type === 'vfd_power_3ph';
  const isColored =
    component.type === 'pilot_lamp' ||
    component.type === 'pilot_lamp_flasher' ||
    component.type === 'pushbutton_pad';
  const isLinearActuator = component.type === 'linear_actuator';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextProps: Record<string, string | number | boolean> = {};
    if (isTimer) {
      const parsed = Number.parseFloat(delaySec);
      if (Number.isFinite(parsed) && parsed > 0) {
        nextProps['delaySec'] = Math.min(3600, Math.max(0.1, parsed));
      }
    }
    if (hasOffDelay) {
      const parsedOff = Number.parseFloat(offDelaySec);
      if (Number.isFinite(parsedOff) && parsedOff > 0) {
        nextProps['offDelaySec'] = Math.min(3600, Math.max(0.1, parsedOff));
      }
    }
    if (isCounter) {
      const parsedCount = Number.parseInt(countPreset, 10);
      if (Number.isFinite(parsedCount) && parsedCount >= 1) {
        nextProps['countPreset'] = Math.min(999, Math.max(1, parsedCount));
      }
    }
    if (isDrive) {
      const parsedRamp = Number.parseFloat(rampSec);
      if (Number.isFinite(parsedRamp) && parsedRamp > 0) {
        nextProps['rampSec'] = Math.min(60, Math.max(0.1, parsedRamp));
      }
    }
    if (isVfd) {
      const parsedFreq = Number.parseFloat(freqHz);
      if (Number.isFinite(parsedFreq) && parsedFreq >= 5) {
        nextProps['freqHz'] = Math.min(100, Math.max(5, parsedFreq));
      }
    }
    if (isColored) {
      nextProps['color'] = lampColor;
    }
    if (isLinearActuator) {
      if (limitStartTag.trim()) {
        nextProps['limitStartTag'] = limitStartTag.trim().slice(0, 32);
      }
      if (limitEndTag.trim()) {
        nextProps['limitEndTag'] = limitEndTag.trim().slice(0, 32);
      }
    }

    updateComponent(component.id, {
      tag: tag.trim().slice(0, 32),
      rotation,
      mirrorX,
      ...(Object.keys(nextProps).length > 0 ? { props: nextProps } : {}),
    });
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setEditingId(null);
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold">
            {t('modals.componentProps.heading')}
          </h2>
          <button
            type="button"
            onClick={() => setEditingId(null)}
            className="rounded px-1.5 text-sm text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4 text-xs">
          <div className="flex items-center justify-between rounded bg-zinc-100 px-2.5 py-1.5 text-zinc-700">
            <span className="font-medium">{t('modals.componentProps.type')}</span>
            <span className="font-mono font-semibold text-zinc-900">
              {catalogEntry ? t(catalogEntry.labelKey) : component.type}
            </span>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-zinc-700">
              {t('modals.componentProps.tag')}
            </span>
            <input
              type="text"
              autoFocus
              maxLength={32}
              value={tag}
              placeholder={t('modals.componentProps.tagPlaceholder')}
              onChange={(e) => setTag(e.target.value)}
              className="rounded border border-zinc-300 px-2 py-1.5 font-mono text-sm font-semibold focus:border-amber-600 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.rotation')}
              </span>
              <select
                value={rotation}
                onChange={(e) =>
                  setRotation(Number.parseInt(e.target.value, 10) as Rotation)
                }
                className="rounded border border-zinc-300 bg-white px-2 py-1.5 focus:border-amber-600 focus:outline-none"
              >
                {ROTATION_OPTIONS.map((rot) => (
                  <option key={rot} value={rot}>
                    {rot}°
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 self-end pb-1.5">
              <input
                type="checkbox"
                checked={mirrorX}
                onChange={(e) => setMirrorX(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-700"
              />
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.mirrorX')}
              </span>
            </label>
          </div>

          {isTimer && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.delaySec')}
              </span>
              <input
                type="number"
                min={0.1}
                max={3600}
                step={0.5}
                value={delaySec}
                onChange={(e) => setDelaySec(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
              />
            </label>
          )}

          {hasOffDelay && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.offDelaySec')}
              </span>
              <input
                type="number"
                min={0.1}
                max={3600}
                step={0.5}
                value={offDelaySec}
                onChange={(e) => setOffDelaySec(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
              />
            </label>
          )}

          {isCounter && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.countPreset')}
              </span>
              <input
                type="number"
                min={1}
                max={999}
                step={1}
                value={countPreset}
                onChange={(e) => setCountPreset(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
              />
            </label>
          )}

          {isLinearActuator && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-zinc-700">
                  {t('modals.componentProps.limitStartTag')}
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={limitStartTag}
                  placeholder="-SQ1"
                  onChange={(e) => setLimitStartTag(e.target.value)}
                  className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-zinc-700">
                  {t('modals.componentProps.limitEndTag')}
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={limitEndTag}
                  placeholder="-SQ2"
                  onChange={(e) => setLimitEndTag(e.target.value)}
                  className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
                />
              </label>
            </div>
          )}

          {isDrive && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.rampSec')}
              </span>
              <input
                type="number"
                min={0.1}
                max={60}
                step={0.5}
                value={rampSec}
                onChange={(e) => setRampSec(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
              />
            </label>
          )}

          {isVfd && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.freqHz')}
              </span>
              <input
                type="number"
                min={5}
                max={100}
                step={1}
                value={freqHz}
                onChange={(e) => setFreqHz(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1.5 font-mono focus:border-amber-600 focus:outline-none"
              />
            </label>
          )}

          {isColored && (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-zinc-700">
                {t('modals.componentProps.lampColor')}
              </span>
              <select
                value={lampColor}
                onChange={(e) => setLampColor(e.target.value)}
                className="rounded border border-zinc-300 bg-white px-2 py-1.5 focus:border-amber-600 focus:outline-none"
              >
                {LAMP_COLOR_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {t(`modals.componentProps.colors.${c}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs">
          <button
            type="button"
            onClick={() => setEditingId(null)}
            className="rounded border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            {t('modals.componentProps.cancel')}
          </button>
          <button
            type="submit"
            className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.componentProps.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
