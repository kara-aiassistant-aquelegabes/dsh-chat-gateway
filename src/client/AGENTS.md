# client

<!-- agents-index:begin -->
## Index

### `entry.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `apply` | 42-47 | `ctx: ClientContext` | Register the dictionaries and the row configuration slot. |

### `models.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `parseAllowedModels` | 38-48 | `text: unknown` | Turn the stored `allowedModelsText` into a deduplicated list, preserving the order the operator wrote. |
| `catalogModelIds` | 56-71 | `catalog: unknown` | Flatten the catalog route answer into unique `provider/model` ids. |
| `modelOptions` | 82-94 | `catalogIds: readonly string[] \| undefined, stored: readonly string[] \| undefined` | Options of the model multi-select: the live catalog first, then stored ids that are no longer in the catalog, so an existing allow list survives a catalog change and can still be removed by hand. |
| `providersFrom` | 102-114 | `data: unknown` | Narrow the model route answer to valid provider entries. |
| `ModelsBlock` | 124-221 | `props: ModelsBlockProps` | Model policy for the channel: the default a chat runs and the list the gateway may use. |
| `ModelsBlock.setAllowed` | 151-154 | `next: string[]` | Store the allow list as one model id per line and clear the save status. |
| `ModelsBlock.setDefault` | 157-160 | `next: string` | Store the default model and clear the save status. |

### `page.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `readDraft` | 39-47 | `state: FormState \| undefined` | Read the form draft from the settings snapshot. |
| `changes` | 56-77 | `draft: Draft, state: FormState \| undefined` | Path operations for every field whose draft differs from the snapshot. |
| `summaryOf` | 86-105 | `props: RowConfigProps, t?: Translate` | Summary line shown on the plugin card before it is opened. |
| `RowConfigPage` | 116-331 | `props: RowConfigProps` | Render the row configuration page. |
| `RowConfigPage.setField` | 143-146 | `key: string, next: boolean \| string` | Update one draft field and clear the previous save status. |
| `RowConfigPage.update` | 149-153 | `key: string` | Build a change handler that writes the target value of one field to the draft. |
| `RowConfigPage.save` | 156-164 | none | Save every field whose draft differs from the Host snapshot. |
| `RowConfigPage.control` | 167-247 | `field: FieldDefinition \| undefined` | Render one field descriptor through its matching native control. |
| `RowConfigPage.renderTabFields` | 250-263 | `fields: readonly FieldDefinition[]` | Render the fields of the active tab, grouping sectioned fields under localized headings. |

### `schema.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `tableFor` | 127-132 | `locale: unknown` | Default reply table for one content locale, falling back to Portuguese. |
| `isDefaultText` | 141-145 | `messageKey: string, text: unknown` | Whether a stored text is empty or still one of the shipped defaults. |
| `defaultText` | 154-156 | `messageKey: string, locale: unknown` | Default text of a reply in one content locale. |
| `formatText` | 166-176 | `t: Translate \| undefined, key: string, params?: Record<string, unknown>` | Replace `{name}` placeholders when a translator ignores params. |

### `searchable-multi-select.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `createSearchableMultiSelect` | 44-187 | `deps: SearchableMultiSelectDeps` | Searchable multi-select field, adapted from the plugin standards asset. |
| `createSearchableMultiSelect.SearchableMultiSelect` | 54-184 | `props: SearchableMultiSelectProps` | Searchable multi-select component backed by the native Input, Checkbox and Button. |
| `createSearchableMultiSelect.SearchableMultiSelect.close` | 76-79 | none | Close the panel and reset the filter text. |
| `createSearchableMultiSelect.SearchableMultiSelect.onPointerDown` | 84-88 | `event: PointerEvent` | Close the panel when a pointer lands outside it. |
| `createSearchableMultiSelect.SearchableMultiSelect.onKeyDown` | 90-92 | `event: KeyboardEvent` | Close the panel when Escape is pressed. |
| `createSearchableMultiSelect.SearchableMultiSelect.toggle` | 103-108 | `optionValue: string` | Toggle one option value in the selection. |

### `searchable-select.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `normalizeOptionText` | 40-45 | `value: unknown` | Normalize text for search by stripping diacritics and lowercasing. |
| `filterOptions` | 54-58 | `options: readonly T[], query: unknown` | Filter selectable options by label, ignoring case and diacritics. |
| `createSearchableSelect` | 66-154 | `deps: SearchableSelectDeps` | Searchable single-select field, adapted from the plugin standards asset. |
| `createSearchableSelect.SearchableSelect` | 73-151 | `props: SearchableSelectProps` | Searchable single-select component backed by the native Menu and Button. |
| `createSearchableSelect.SearchableSelect.close` | 97-100 | none | Close the menu and reset the filter text. |

### `variables.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `resolveLocale` | 27-32 | `value: unknown` | Resolve the stored content locale for the variable descriptions. |
| `VariablesPanel` | 40-61 | `{ tr: panelTr, locale: panelLocale }: VariablesPanelProps` | Render the placeholder table of the Messages tab. |
<!-- agents-index:end -->

<!-- folder-indexes:begin -->
## Folder indexes

- [src/client/locales/AGENTS.md](locales/AGENTS.md)
<!-- folder-indexes:end -->
