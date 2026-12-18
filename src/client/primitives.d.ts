declare module '@deepseek-ai/dsh-client-ui-primitives/client' {
  import type * as React from 'react';

  export interface SegmentedTabsItem {
    value: string;
    label: React.ReactNode;
    id: string;
    panelId: string;
  }

  export interface SegmentedTabsProps {
    items: readonly SegmentedTabsItem[];
    value: string;
    onChange: (value: string) => void;
    label: string;
  }

  export interface MenuItem {
    id: string;
    label: React.ReactNode;
    disabled?: boolean;
  }

  export interface MenuSearch {
    label: string;
    value: string;
    onChange: (value: string) => void;
    clearLabel?: string;
    emptyMessage?: string;
  }

  export interface MenuProps {
    open: boolean;
    anchor: React.ReactNode;
    items: readonly MenuItem[];
    selectedId?: string;
    onSelect?: (id: string) => void;
    onClose: () => void;
    search?: MenuSearch;
    maxVisibleRows?: number;
    portal?: boolean;
    align?: 'start' | 'end';
    side?: 'bottom' | 'top' | 'right';
  }

  export interface SwitchProps {
    checked: boolean;
    onChange: (next: boolean) => void;
    label: string;
    disabled?: boolean;
    title?: string;
    describedBy?: string;
  }

  export interface CheckboxProps {
    checked: boolean;
    onChange: (next: boolean) => void;
    label: string;
    disabled?: boolean;
    title?: string;
  }

  export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'> {
    value?: string;
    icon?: React.ReactNode;
    ref?: React.Ref<HTMLInputElement>;
  }

  export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'ghost' | 'outline' | 'toolbar';
    size?: 'md' | 'sm';
    icon?: React.ReactNode;
    children?: React.ReactNode;
  }

  export const SegmentedTabs: React.ComponentType<SegmentedTabsProps>;
  export const Menu: React.ComponentType<MenuProps>;
  export const Switch: React.ComponentType<SwitchProps>;
  export const Checkbox: React.ComponentType<CheckboxProps>;
  export const Input: React.ComponentType<InputProps>;
  export const Button: React.ComponentType<ButtonProps>;
}
