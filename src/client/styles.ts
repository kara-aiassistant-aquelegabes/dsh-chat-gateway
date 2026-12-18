/**
 * Inline styles of the settings page, built only from theme tokens.
 *
 * Every color goes through a `--dsw-alias-*` token so light and dark themes
 * follow the shell without hardcoded values.
 */
import type { CSSProperties } from 'react';

/** Shared style map of the row configuration page and its fields. */
export const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '720px' },
  title: { margin: 0, fontSize: '16px' },
  row: { display: 'flex', flexDirection: 'column', gap: '5px' },
  label: { fontSize: '13px', fontWeight: 500, color: 'var(--dsw-alias-label-primary)' },
  hint: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
  area: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '74px',
    font: 'inherit',
    fontFamily: 'var(--ds-font-family-code, monospace)',
    padding: '6px 8px',
    borderRadius: 'var(--dsw-radius-md)',
    border: '1px solid var(--dsw-alias-border-l4)',
    background: 'var(--dsw-alias-bg-layer-1)',
    color: 'var(--dsw-alias-label-primary)',
  },
  footer: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' },
  status: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
  note: { fontSize: '13px', color: 'var(--dsw-alias-label-secondary)' },
  panel: { display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '6px' },
  section: { display: 'flex', flexDirection: 'column', gap: '10px' },
  sectionTitle: { margin: '2px 0 0', fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-secondary)' },
  varsList: { display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' },
  varsRow: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' },
  varsName: { fontFamily: 'var(--ds-font-family-code, monospace)', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
  varsDoc: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' },
} satisfies Record<string, CSSProperties>;

/** Style map of the searchable select and multi-select controls. */
export const searchStyles = {
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  multiField: { position: 'relative', display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)' },
  trigger: {
    minWidth: 160,
    width: '100%',
    minHeight: 32,
    padding: '6px 10px',
    textAlign: 'left',
    color: 'var(--dsw-alias-label-primary)',
    background: 'var(--dsw-alias-bg-layer-1)',
    border: '1px solid var(--dsw-alias-border-l4)',
    borderRadius: 'var(--dsw-radius-md)',
    cursor: 'pointer',
  },
  panel: {
    position: 'absolute',
    top: 'calc(100% + 4px)',
    left: 0,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    width: 'min(360px, calc(100vw - 24px))',
    maxHeight: 320,
    overflow: 'auto',
    padding: 8,
    background: 'var(--dsw-alias-bg-layer-3)',
    border: '1px solid var(--dsw-alias-border-l2)',
    borderRadius: 'var(--dsw-radius-md)',
    boxShadow: 'var(--dsw-elevation-prominent)',
  },
  options: { display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 0' },
  empty: { margin: 0, padding: '8px 2px', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12.5 },
  footer: { display: 'flex', justifyContent: 'flex-end', paddingTop: 2 },
  clear: {
    border: 0,
    background: 'transparent',
    color: 'var(--dsw-alias-state-business-primary)',
    cursor: 'pointer',
    fontSize: 12.5,
  },
} satisfies Record<string, CSSProperties>;
