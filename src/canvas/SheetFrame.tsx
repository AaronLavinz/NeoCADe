import { memo } from 'react';
import {
  GRID_STEP,
  type SheetFormat,
  type StrokeWeight,
  type TitleBlock,
} from '../model/types';
import { getSheetMetrics } from './sheetMetrics';
import { getStrokeWeightConfig, scaleStroke } from './strokeWeight';
import { useTranslation } from '../i18n/useTranslation';

interface SheetFrameProps {
  readonly format: SheetFormat;
  readonly showGrid: boolean;
  readonly titleBlock: TitleBlock;
  readonly readOnly: boolean;
  readonly onEditTitleBlock: () => void;
  readonly strokeWeight?: StrokeWeight;
}

const FRAME_COLOR = '#52525B';

export const SheetFrame = memo(function SheetFrame({
  format,
  showGrid,
  titleBlock,
  readOnly,
  onEditTitleBlock,
  strokeWeight = 'normal',
}: SheetFrameProps) {
  const { t } = useTranslation();
  const { strokeScale } = getStrokeWeightConfig(strokeWeight);
  const sw = (base: number) => scaleStroke(base, strokeScale);
  const metrics = getSheetMetrics(format);
  const { width, height, margin, titleBlockHeight, columns, rows } = metrics;

  const innerX = margin;
  const innerY = margin;
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;

  const colW = innerW / columns.length;
  const rowH = innerH / rows.length;

  // Title block sits along the bottom inside the inner frame
  const tbX = innerX;
  const tbY = innerY + innerH - titleBlockHeight;
  const tbW = innerW;
  const tbH = titleBlockHeight;

  // Proportional column splits matching CADe_SIMU title block
  const c1 = tbX + tbW * 0.11; // Labels (Dibujado / Comprob.)
  const c2 = tbX + tbW * 0.21; // Date
  const c3 = tbX + tbW * 0.35; // Names
  const c4 = tbX + tbW * 0.45; // Signatures
  const c5 = tbX + tbW * 0.67; // Entity
  const c6 = tbX + tbW * 0.90; // Title / File
  const midY = tbY + tbH / 2;

  const patternId = `neocade-grid-${format}`;

  return (
    <g className="neocade-sheet-frame">
      {/* Paper drop shadow & sheet background */}
      <rect
        x={4}
        y={4}
        width={width}
        height={height}
        fill="#18181B"
        fillOpacity={0.14}
        className="neocade-no-print"
      />
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="#FFFFFF"
        stroke={FRAME_COLOR}
        strokeWidth={sw(1.6)}
      />

      {/* Interior dot grid */}
      {showGrid && (
        <>
          <defs>
            <pattern
              id={patternId}
              width={GRID_STEP}
              height={GRID_STEP}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={0} cy={0} r={0.75} fill="#A1A1AA" fillOpacity={0.55} />
            </pattern>
          </defs>
          <rect
            x={innerX}
            y={innerY}
            width={innerW}
            height={innerH - titleBlockHeight}
            fill={`url(#${patternId})`}
            className="neocade-grid neocade-no-print"
          />
        </>
      )}

      {/* Inner IEC frame border */}
      <rect
        x={innerX}
        y={innerY}
        width={innerW}
        height={innerH}
        fill="none"
        stroke={FRAME_COLOR}
        strokeWidth={sw(1.4)}
      />

      {/* Column dividers and letters (A..H / A..L) */}
      {columns.map((col, idx) => {
        const x = innerX + idx * colW;
        const centerX = x + colW / 2;
        return (
          <g key={`col-${col}`}>
            {idx > 0 && (
              <>
                <line x1={x} y1={0} x2={x} y2={innerY} stroke={FRAME_COLOR} strokeWidth={sw(0.8)} />
                <line
                  x1={x}
                  y1={innerY + innerH}
                  x2={x}
                  y2={height}
                  stroke={FRAME_COLOR}
                  strokeWidth={sw(0.8)}
                />
              </>
            )}
            <text
              x={centerX}
              y={innerY / 2 + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {col}
            </text>
            <text
              x={centerX}
              y={innerY + innerH + margin / 2 + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {col}
            </text>
          </g>
        );
      })}

      {/* Row dividers and numbers (1..5 / 1..7) */}
      {rows.map((row, idx) => {
        const y = innerY + idx * rowH;
        const centerY = y + rowH / 2;
        return (
          <g key={`row-${row}`}>
            {idx > 0 && (
              <>
                <line x1={0} y1={y} x2={innerX} y2={y} stroke={FRAME_COLOR} strokeWidth={sw(0.8)} />
                <line
                  x1={innerX + innerW}
                  y1={y}
                  x2={width}
                  y2={y}
                  stroke={FRAME_COLOR}
                  strokeWidth={sw(0.8)}
                />
              </>
            )}
            <text
              x={innerX / 2}
              y={centerY + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {row}
            </text>
            <text
              x={innerX + innerW + margin / 2}
              y={centerY + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {row}
            </text>
          </g>
        );
      })}

      {/* IEC centering marks */}
      <g stroke={FRAME_COLOR} strokeWidth={sw(1.6)}>
        <line x1={width / 2} y1={0} x2={width / 2} y2={innerY + 4} />
        <line x1={width / 2} y1={height} x2={width / 2} y2={height - margin - 4} />
        <line x1={0} y1={height / 2} x2={innerX + 4} y2={height / 2} />
        <line x1={width} y1={height / 2} x2={width - margin - 4} y2={height / 2} />
      </g>

      {/* Editable IEC 61082 Title Block (Cajetín) */}
      <g
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!readOnly) {
            onEditTitleBlock();
          }
        }}
        className={readOnly ? undefined : 'cursor-pointer'}
      >
        {!readOnly && <title>{t('sheet.titleBlock.editHint')}</title>}

        {/* White backdrop so grid doesn't bleed through */}
        <rect
          x={tbX}
          y={tbY}
          width={tbW}
          height={tbH}
          fill="#FAFAFA"
          stroke={FRAME_COLOR}
          strokeWidth={sw(1.3)}
        />

        {/* Horizontal divider */}
        <line x1={tbX} y1={midY} x2={c4} y2={midY} stroke={FRAME_COLOR} strokeWidth={sw(0.9)} />
        <line x1={c5} y1={midY} x2={c6} y2={midY} stroke={FRAME_COLOR} strokeWidth={sw(0.9)} />

        {/* Vertical dividers */}
        {[c1, c2, c3, c4, c5, c6].map((x, i) => (
          <line
            key={`tb-col-${i}`}
            x1={x}
            y1={tbY}
            x2={x}
            y2={tbY + tbH}
            stroke={FRAME_COLOR}
            strokeWidth={sw(0.9)}
          />
        ))}

        {/* Row 1 & 2 left labels */}
        <text x={tbX + 5} y={tbY + 17} fontSize={7.5} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.drawnBy')}
        </text>
        <text x={tbX + 5} y={midY + 17} fontSize={7.5} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.checkedBy')}
        </text>

        {/* Date */}
        <text x={c1 + 4} y={tbY + 9} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.date')}
        </text>
        <text x={c1 + 4} y={tbY + 21} fontSize={8} fill="#18181B" fontFamily="monospace">
          {titleBlock.date}
        </text>

        {/* Drawn by / Checked by values */}
        <text x={c2 + 5} y={tbY + 17} fontSize={8.5} fill="#18181B" fontFamily="sans-serif">
          {titleBlock.drawnBy}
        </text>
        <text x={c2 + 5} y={midY + 17} fontSize={8.5} fill="#18181B" fontFamily="sans-serif">
          {titleBlock.checkedBy}
        </text>

        {/* Signatures */}
        <text x={c3 + 4} y={tbY + 9} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.firm')}
        </text>
        <text x={c3 + 4} y={tbY + 21} fontSize={8} fill="#18181B" fontFamily="sans-serif">
          {titleBlock.firm}
        </text>

        {/* Entity */}
        <text x={c4 + 5} y={tbY + 10} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.entity')}
        </text>
        <text
          x={c4 + (c5 - c4) / 2}
          y={tbY + 34}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={700}
          fill="#18181B"
          fontFamily="sans-serif"
        >
          {titleBlock.entity}
        </text>

        {/* Title (top) & File (bottom) */}
        <text x={c5 + 5} y={tbY + 9} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.title')}
        </text>
        <text x={c5 + 5} y={tbY + 21} fontSize={8.5} fontWeight={700} fill="#18181B" fontFamily="sans-serif">
          {titleBlock.title}
        </text>
        <text x={c5 + 5} y={midY + 9} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.fileName')}
        </text>
        <text x={c5 + 5} y={midY + 21} fontSize={7.5} fill="#3F3F46" fontFamily="monospace">
          {titleBlock.fileName}
        </text>

        {/* Sheet number */}
        <text x={c6 + 5} y={tbY + 10} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.sheetNumber')}
        </text>
        <text
          x={c6 + (tbX + tbW - c6) / 2}
          y={tbY + 35}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={700}
          fill="#18181B"
          fontFamily="sans-serif"
        >
          {titleBlock.sheetNumber}
        </text>
      </g>
    </g>
  );
});
