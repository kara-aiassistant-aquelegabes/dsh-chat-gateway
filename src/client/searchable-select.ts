/**
 * Searchable single select of the settings page.
 *
 * Adapted from the plugin standards asset: the trigger is the native Button
 * and the dropdown is the native Menu, so every label comes from the caller's
 * locale dictionary.
 */
import * as React from 'react';
import { Button, Menu } from '@deepseek-ai/dsh-client-ui-primitives/client';
import { searchStyles } from './styles';
import type { SelectOption } from './types';

/** Props of the searchable single select. */
export interface SearchableSelectProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  placeholder: string;
  searchLabel: string;
  emptyMessage: string;
  clearLabel: string;
  disabled?: boolean;
  portal?: boolean;
}

/** Atoms the factory binds the component to. */
export interface SearchableSelectDeps {
  React: typeof React;
  Menu: typeof Menu;
  Button: typeof Button;
}

/**
 * Normalize text for search by stripping diacritics and lowercasing.
 *
 * @param value - raw search text.
 * @returns normalized text.
 */
function normalizeOptionText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

/**
 * Filter selectable options by label, ignoring case and diacritics.
 *
 * @param options - selectable options with a display label.
 * @param query - typed search text.
 * @returns options matching the query.
 */
export function filterOptions<T extends { label: string }>(options: readonly T[], query: unknown): T[] {
  const needle = normalizeOptionText(query);
  if (needle === '') return [...options];
  return options.filter((option) => normalizeOptionText(option.label).includes(needle));
}

/**
 * Searchable single-select field, adapted from the plugin standards asset.
 *
 * @param deps - React runtime and native Menu and Button atoms.
 * @returns the SearchableSelect component.
 */
export function createSearchableSelect(deps: SearchableSelectDeps): (props: SearchableSelectProps) => React.ReactElement {
  const runtime = deps.React;
  const NativeMenu = deps.Menu;
  const NativeButton = deps.Button;
  const create = runtime.createElement;

  /** Searchable single-select component backed by the native Menu and Button. */
  function SearchableSelect(props: SearchableSelectProps): React.ReactElement {
    const {
      label,
      value,
      options,
      onChange,
      placeholder,
      searchLabel,
      emptyMessage,
      clearLabel,
      disabled = false,
      portal = false,
    } = props;
    const [open, setOpen] = runtime.useState(false);
    const [query, setQuery] = runtime.useState('');
    const selected = options.find((option) => option.value === value);
    const visible = filterOptions(options, query);
    const items = visible.map((option) => ({
      id: String(option.value),
      label: option.label,
      disabled: option.disabled === true,
    }));

    /** Close the menu and reset the filter text. */
    function close(): void {
      setOpen(false);
      setQuery('');
    }

    const anchor = create(
      NativeButton,
      {
        type: 'button',
        variant: 'outline',
        'aria-label': label,
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        disabled,
        onClick: () => {
          if (open) close();
          else {
            setQuery('');
            setOpen(true);
          }
        },
        style: searchStyles.trigger,
      },
      selected === undefined ? placeholder : selected.label,
    );

    return create(
      'div',
      { style: searchStyles.field, 'data-searchable-select': true },
      create('span', { style: searchStyles.label }, label),
      create(NativeMenu, {
        open,
        anchor,
        items,
        selectedId: selected === undefined ? undefined : String(selected.value),
        onSelect: (id: string) => {
          const next = options.find((option) => String(option.value) === id);
          if (next !== undefined) onChange(next.value);
          close();
        },
        onClose: close,
        search: {
          label: searchLabel,
          value: query,
          onChange: setQuery,
          clearLabel,
          emptyMessage,
        },
        maxVisibleRows: 10,
        portal,
        align: 'start',
        side: 'bottom',
      }),
    );
  }

  return SearchableSelect;
}

/** Adapted searchable single select bound to the native atoms. */
export const SearchableSelect = createSearchableSelect({ React, Menu, Button });
