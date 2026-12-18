/**
 * Searchable multi-select of the settings page.
 *
 * Adapted from the plugin standards asset: the trigger and the clear action
 * are native Buttons, the list uses native Checkbox options and the search
 * field is the native Input.
 */
import * as React from 'react';
import { Button, Checkbox, Input } from '@deepseek-ai/dsh-client-ui-primitives/client';
import { filterOptions } from './searchable-select';
import { searchStyles } from './styles';
import type { SelectOption } from './types';

export { filterOptions };

/** Props of the searchable multi-select. */
export interface SearchableMultiSelectProps {
  label: string;
  values: readonly string[];
  options: readonly SelectOption[];
  onChange: (values: string[]) => void;
  summary: (selectedOptions: readonly SelectOption[]) => string;
  placeholder: string;
  searchLabel: string;
  emptyMessage: string;
  clearLabel: string;
  disabled?: boolean;
}

/** Atoms the factory binds the component to. */
export interface SearchableMultiSelectDeps {
  React: typeof React;
  Input: typeof Input;
  Checkbox: typeof Checkbox;
  Button: typeof Button;
}

/**
 * Searchable multi-select field, adapted from the plugin standards asset.
 *
 * @param deps - React runtime and native Input, Checkbox and Button atoms.
 * @returns the SearchableMultiSelect component.
 */
export function createSearchableMultiSelect(
  deps: SearchableMultiSelectDeps,
): (props: SearchableMultiSelectProps) => React.ReactElement {
  const runtime = deps.React;
  const inputAtom = deps.Input;
  const checkboxAtom = deps.Checkbox;
  const buttonAtom = deps.Button;
  const create = runtime.createElement;

  /** Searchable multi-select component backed by the native Input, Checkbox and Button. */
  function SearchableMultiSelect(props: SearchableMultiSelectProps): React.ReactElement {
    const {
      label,
      values,
      options,
      onChange,
      summary,
      placeholder,
      searchLabel,
      emptyMessage,
      clearLabel,
      disabled = false,
    } = props;
    const [open, setOpen] = runtime.useState(false);
    const [query, setQuery] = runtime.useState('');
    const rootRef = runtime.useRef<HTMLDivElement | null>(null);
    const inputRef = runtime.useRef<HTMLInputElement | null>(null);
    const selectedSet = new Set(values);
    const selectedOptions = options.filter((option) => selectedSet.has(option.value));
    const visible = filterOptions(options, query);

    /** Close the panel and reset the filter text. */
    function close(): void {
      setOpen(false);
      setQuery('');
    }

    runtime.useEffect(() => {
      if (!open) return undefined;
      /** Close the panel when a pointer lands outside it. */
      function onPointerDown(event: PointerEvent): void {
        if (rootRef.current !== null && event.target instanceof Node && !rootRef.current.contains(event.target)) {
          close();
        }
      }
      /** Close the panel when Escape is pressed. */
      function onKeyDown(event: KeyboardEvent): void {
        if (event.key === 'Escape') close();
      }
      document.addEventListener('pointerdown', onPointerDown);
      document.addEventListener('keydown', onKeyDown);
      inputRef.current?.focus();
      return () => {
        document.removeEventListener('pointerdown', onPointerDown);
        document.removeEventListener('keydown', onKeyDown);
      };
    }, [open]);

    /** Toggle one option value in the selection. */
    function toggle(optionValue: string): void {
      const next = selectedSet.has(optionValue)
        ? values.filter((item) => item !== optionValue)
        : [...values, optionValue];
      onChange(next);
    }

    const trigger = create(
      buttonAtom,
      {
        type: 'button',
        variant: 'outline',
        'aria-label': label,
        'aria-haspopup': 'true',
        'aria-expanded': open,
        disabled,
        onClick: () => {
          if (open) close();
          else setOpen(true);
        },
        style: searchStyles.trigger,
      },
      selectedOptions.length === 0 ? placeholder : summary(selectedOptions),
    );

    const panel = open
      ? create(
          'div',
          { role: 'group', 'aria-label': label, style: searchStyles.panel },
          create(inputAtom, {
            ref: inputRef,
            value: query,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
            placeholder: searchLabel,
            'aria-label': searchLabel,
          }),
          visible.length === 0
            ? create('p', { role: 'status', style: searchStyles.empty }, emptyMessage)
            : create(
                'div',
                { style: searchStyles.options },
                visible.map((option) =>
                  create(checkboxAtom, {
                    key: String(option.value),
                    label: option.label,
                    checked: selectedSet.has(option.value),
                    disabled: option.disabled === true,
                    onChange: () => toggle(option.value),
                  }),
                ),
              ),
          create(
            'div',
            { style: searchStyles.footer },
            create(
              buttonAtom,
              {
                type: 'button',
                variant: 'ghost',
                size: 'sm',
                disabled: values.length === 0,
                onClick: () => onChange([]),
                style: searchStyles.clear,
              },
              clearLabel,
            ),
          ),
        )
      : null;

    return create(
      'div',
      {
        ref: rootRef,
        style: searchStyles.multiField,
        'data-searchable-multi-select': true,
      },
      create('span', { style: searchStyles.label }, label),
      trigger,
      panel,
    );
  }

  return SearchableMultiSelect;
}

/** Adapted searchable multi-select bound to the native atoms. */
export const SearchableMultiSelect = createSearchableMultiSelect({ React, Input, Checkbox, Button });
