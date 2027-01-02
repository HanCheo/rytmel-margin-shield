import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

const FALLBACK_THUMB_SVG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">' +
    '<rect width="96" height="96" rx="14" fill="#F1F2F4"/>' +
    '<rect x="22" y="24" width="52" height="48" rx="8" fill="none" stroke="#8A8A8A" stroke-width="4"/>' +
    '<circle cx="38" cy="40" r="5" fill="#8A8A8A"/>' +
    '<path d="M26 64l14-14 10 10 10-12 10 16" fill="none" stroke="#8A8A8A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>',
)}`;

interface ValueElement extends HTMLElement {
  value: string;
}

interface CheckboxElement extends HTMLElement {
  checked: boolean;
  indeterminate?: boolean;
}

interface ModalElement extends HTMLElement {
  showOverlay?: () => void;
  hideOverlay?: () => void;
}

function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function ProductThumbnail({
  src,
  alt,
}: {
  src?: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onError = () => setFailed(true);
    el.addEventListener('error', onError);
    return () => el.removeEventListener('error', onError);
  }, []);

  const resolvedSrc = !failed && src && src.trim().length > 0 ? src : FALLBACK_THUMB_SVG;

  return (
    <span className="sku-thumb-box">
      <s-thumbnail
        ref={ref as never}
        size="small"
        loading="lazy"
        src={resolvedSrc}
        alt={alt}
      />
    </span>
  );
}

export function PolarisTextField({
  id,
  label,
  labelAccessibilityVisibility,
  value,
  placeholder,
  disabled,
  required,
  prefix,
  suffix,
  onChange,
  onBlur,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  value: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  prefix?: string;
  suffix?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const ref = useRef<ValueElement | null>(null);
  const onChangeRef = useLatestRef(onChange);
  const onBlurRef = useLatestRef(onBlur);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleInput = (e: Event) => {
      const next = (e.currentTarget as ValueElement).value ?? '';
      onChangeRef.current(next);
    };
    const handleBlur = () => onBlurRef.current?.();
    el.addEventListener('input', handleInput);
    el.addEventListener('change', handleInput);
    el.addEventListener('blur', handleBlur);
    return () => {
      el.removeEventListener('input', handleInput);
      el.removeEventListener('change', handleInput);
      el.removeEventListener('blur', handleBlur);
    };
  }, [onChangeRef, onBlurRef]);

  useEffect(() => {
    const el = ref.current;
    if (el && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  return (
    <s-text-field
      ref={ref as never}
      id={id}
      label={label}
      labelAccessibilityVisibility={labelAccessibilityVisibility}
      value={value}
      placeholder={placeholder}
      disabled={disabled || undefined}
      required={required || undefined}
      prefix={prefix}
      suffix={suffix}
    />
  );
}

export function PolarisNumberField({
  id,
  label,
  labelAccessibilityVisibility,
  value,
  placeholder,
  min,
  max,
  step,
  prefix,
  suffix,
  disabled,
  error,
  onChange,
  onBlur,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  value: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const ref = useRef<ValueElement | null>(null);
  const onChangeRef = useLatestRef(onChange);
  const onBlurRef = useLatestRef(onBlur);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleInput = (e: Event) => {
      const next = (e.currentTarget as ValueElement).value ?? '';
      onChangeRef.current(next);
    };
    const handleBlur = () => onBlurRef.current?.();
    el.addEventListener('input', handleInput);
    el.addEventListener('change', handleInput);
    el.addEventListener('blur', handleBlur);
    return () => {
      el.removeEventListener('input', handleInput);
      el.removeEventListener('change', handleInput);
      el.removeEventListener('blur', handleBlur);
    };
  }, [onChangeRef, onBlurRef]);

  useEffect(() => {
    const el = ref.current;
    if (el && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  return (
    <s-number-field
      ref={ref as never}
      id={id}
      label={label}
      labelAccessibilityVisibility={labelAccessibilityVisibility}
      value={value}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      prefix={prefix}
      suffix={suffix}
      disabled={disabled || undefined}
      error={error || undefined}
    />
  );
}

export function PolarisSearchField({
  id,
  label,
  labelAccessibilityVisibility = 'exclusive',
  value,
  placeholder,
  onChange,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<ValueElement | null>(null);
  const onChangeRef = useLatestRef(onChange);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleInput = (e: Event) => {
      const next = (e.currentTarget as ValueElement).value ?? '';
      onChangeRef.current(next);
    };
    el.addEventListener('input', handleInput);
    el.addEventListener('change', handleInput);
    return () => {
      el.removeEventListener('input', handleInput);
      el.removeEventListener('change', handleInput);
    };
  }, [onChangeRef]);

  useEffect(() => {
    const el = ref.current;
    if (el && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  return (
    <s-search-field
      ref={ref as never}
      id={id}
      label={label}
      labelAccessibilityVisibility={labelAccessibilityVisibility}
      value={value}
      placeholder={placeholder}
    />
  );
}

export function PolarisTextArea({
  id,
  label,
  value,
  placeholder,
  rows = 6,
  onChange,
}: {
  id?: string;
  label: string;
  value: string;
  placeholder?: string;
  rows?: number;
  onChange: (value: string) => void;
}) {
  const ref = useRef<ValueElement | null>(null);
  const onChangeRef = useLatestRef(onChange);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleInput = (e: Event) => {
      const next = (e.currentTarget as ValueElement).value ?? '';
      onChangeRef.current(next);
    };
    el.addEventListener('input', handleInput);
    el.addEventListener('change', handleInput);
    return () => {
      el.removeEventListener('input', handleInput);
      el.removeEventListener('change', handleInput);
    };
  }, [onChangeRef]);

  useEffect(() => {
    const el = ref.current;
    if (el && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  return (
    <s-text-area
      ref={ref as never}
      id={id}
      label={label}
      value={value}
      placeholder={placeholder}
      rows={rows}
    />
  );
}

export interface ComboboxOption {
  value: string;
  label: string;
}

function useFloatingMenuPosition(
  anchorRef: React.RefObject<HTMLElement | null>,
  open: boolean,
): CSSProperties | null {
  const [style, setStyle] = useState<CSSProperties | null>(null);

  const update = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 220 && rect.top > 220;
    const maxHeight = Math.max(120, Math.min(260, (openUp ? rect.top : spaceBelow) - 12));
    setStyle({
      position: 'fixed',
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8)),
      width: Math.min(Math.max(rect.width, 180), window.innerWidth - 16),
      maxHeight,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    });
  }, [anchorRef]);

  useEffect(() => {
    if (!open) return;
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, update]);

  return open ? style : null;
}

function ComboboxChevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`polaris-combobox-chevron ${open ? 'is-open' : ''}`}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.25 6.25 8 10l3.75-3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PolarisCombobox({
  id,
  label,
  labelAccessibilityVisibility,
  value,
  options,
  placeholder,
  emptyText = 'No matching options',
  disabled,
  onChange,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  value: string;
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const autoId = useId();
  const inputId = id || `cb-${autoId}`;
  const listboxId = `${inputId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );
  const selectedLabel = selectedOption?.label ?? value;

  const filteredOptions = useMemo(() => {
    if (!isFiltering) return options;
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q),
    );
  }, [options, query, isFiltering]);

  const menuStyle = useFloatingMenuPosition(controlRef, open);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
        setIsFiltering(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (activeIndex >= filteredOptions.length) {
      setActiveIndex(Math.max(0, filteredOptions.length - 1));
    }
  }, [open, filteredOptions.length, activeIndex]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const activeEl = menuRef.current.querySelector<HTMLElement>(
      `[id="${listboxId}-opt-${activeIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, listboxId]);

  function openMenu() {
    if (disabled) return;
    setOpen(true);
    setIsFiltering(false);
    setQuery('');
    const idx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);
  }

  function closeMenu() {
    setOpen(false);
    setIsFiltering(false);
    setQuery('');
  }

  function commitOption(opt: ComboboxOption) {
    onChange(opt.value);
    closeMenu();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      }
    } else if (e.key === 'Home' && open && filteredOptions.length > 0) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && open && filteredOptions.length > 0) {
      e.preventDefault();
      setActiveIndex(filteredOptions.length - 1);
    } else if (e.key === 'Enter' && open) {
      if (filteredOptions[activeIndex]) {
        e.preventDefault();
        commitOption(filteredOptions[activeIndex]);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      closeMenu();
    } else if (e.key === 'Tab' && open) {
      closeMenu();
    }
  }

  const displayValue = open ? (isFiltering ? query : '') : selectedLabel;
  const activeDescendant =
    open && filteredOptions[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className="polaris-combobox">
      <label
        htmlFor={inputId}
        className={
          labelAccessibilityVisibility === 'exclusive' ? 'sr-only' : 'polaris-field-label'
        }
      >
        {label}
      </label>
      <div
        ref={controlRef}
        className={`polaris-combobox-control ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendant}
          className="polaris-combobox-input"
          value={displayValue}
          placeholder={open ? selectedLabel : (placeholder ?? selectedLabel)}
          disabled={disabled}
          onFocus={() => {
            openMenu();
          }}
          onClick={() => {
            if (!open) openMenu();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsFiltering(true);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={label}
          className="polaris-combobox-toggle"
          onMouseDown={(e) => {
            e.preventDefault();
            if (open) {
              closeMenu();
            } else {
              inputRef.current?.focus();
              openMenu();
            }
          }}
        >
          <ComboboxChevron open={open} />
        </button>
      </div>
      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="polaris-combobox-menu"
            style={menuStyle}
          >
            {filteredOptions.length === 0 ? (
              <li className="polaris-combobox-empty" role="presentation">
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`polaris-combobox-option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitOption(opt);
                    }}
                  >
                    <span className="polaris-combobox-opt-label">{opt.label}</span>
                    {isSelected && (
                      <svg
                        className="polaris-combobox-tick"
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3.5 8.5 6.5 11.5 12.5 4.75"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </li>
                );
              })
            )}
          </ul>,
          document.body,
        )}
    </div>
  );
}

export function PolarisMultiCombobox({
  id,
  label,
  labelAccessibilityVisibility,
  values,
  options,
  placeholder,
  emptyText = 'No matching options',
  selectedCountLabel,
  disabled,
  onChange,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  values: string[];
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  selectedCountLabel?: string;
  disabled?: boolean;
  onChange: (values: string[]) => void;
}) {
  const autoId = useId();
  const inputId = id || `mcb-${autoId}`;
  const listboxId = `${inputId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedSet = useMemo(() => new Set(values), [values]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q),
    );
  }, [options, query]);

  const menuStyle = useFloatingMenuPosition(controlRef, open);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (activeIndex >= filteredOptions.length) {
      setActiveIndex(Math.max(0, filteredOptions.length - 1));
    }
  }, [open, filteredOptions.length, activeIndex]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const activeEl = menuRef.current.querySelector<HTMLElement>(
      `[id="${listboxId}-opt-${activeIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, listboxId]);

  function toggleValue(val: string) {
    if (selectedSet.has(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
    setQuery('');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(Math.max(0, filteredOptions.length - 1));
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      }
    } else if (e.key === 'Enter' && open) {
      if (filteredOptions[activeIndex]) {
        e.preventDefault();
        toggleValue(filteredOptions[activeIndex].value);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    } else if (e.key === 'Backspace' && query === '' && values.length > 0) {
      onChange(values.slice(0, -1));
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
      setQuery('');
    }
  }

  const activeDescendant =
    open && filteredOptions[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className="polaris-combobox">
      <label
        htmlFor={inputId}
        className={
          labelAccessibilityVisibility === 'exclusive' ? 'sr-only' : 'polaris-field-label'
        }
      >
        {label}
      </label>
      <div
        ref={controlRef}
        className={`polaris-combobox-control ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendant}
          className="polaris-combobox-input"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onClick={() => {
            if (!disabled && !open) setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
        />
        {values.length > 0 && (
          <span
            className="polaris-combobox-count"
            aria-label={selectedCountLabel}
            title={selectedCountLabel}
          >
            {values.length}
          </span>
        )}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={label}
          className="polaris-combobox-toggle"
          onMouseDown={(e) => {
            e.preventDefault();
            if (open) {
              setOpen(false);
              setQuery('');
            } else {
              inputRef.current?.focus();
              setOpen(true);
            }
          }}
        >
          <ComboboxChevron open={open} />
        </button>
      </div>
      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
            className="polaris-combobox-menu"
            style={menuStyle}
          >
            {filteredOptions.length === 0 ? (
              <li className="polaris-combobox-empty" role="presentation">
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = selectedSet.has(opt.value);
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`polaris-combobox-option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      toggleValue(opt.value);
                    }}
                  >
                    <span
                      className={`polaris-combobox-checkbox ${isSelected ? 'is-checked' : ''}`}
                      aria-hidden="true"
                    >
                      {isSelected && (
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                          <path
                            d="M2.5 6.25 5 8.75 9.75 3.5"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    <span className="polaris-combobox-opt-label">{opt.label}</span>
                  </li>
                );
              })
            )}
          </ul>,
          document.body,
        )}
    </div>
  );
}

export function PolarisCheckbox({
  id,
  label,
  labelAccessibilityVisibility,
  accessibilityLabel,
  checked,
  indeterminate,
  disabled,
  onChange,
}: {
  id?: string;
  label?: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  accessibilityLabel?: string;
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const ref = useRef<CheckboxElement | null>(null);
  const onChangeRef = useLatestRef(onChange);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleChange = (e: Event) => {
      const next = Boolean((e.currentTarget as CheckboxElement).checked);
      onChangeRef.current(next);
    };
    el.addEventListener('change', handleChange);
    el.addEventListener('input', handleChange);
    return () => {
      el.removeEventListener('change', handleChange);
      el.removeEventListener('input', handleChange);
    };
  }, [onChangeRef]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.checked !== checked) {
      el.checked = checked;
    }
    if (indeterminate !== undefined && el.indeterminate !== indeterminate) {
      el.indeterminate = indeterminate;
    }
  }, [checked, indeterminate]);

  return (
    <s-checkbox
      ref={ref as never}
      id={id}
      label={label}
      labelAccessibilityVisibility={labelAccessibilityVisibility}
      accessibilityLabel={accessibilityLabel}
      checked={checked || undefined}
      indeterminate={indeterminate || undefined}
      disabled={disabled || undefined}
    />
  );
}

export function PolarisModal({
  open,
  heading,
  size = 'large',
  padding = 'base',
  onClose,
  primaryAction,
  secondaryActions,
  children,
}: {
  open: boolean;
  heading: string;
  size?: 'small-100' | 'small' | 'base' | 'large' | 'large-100';
  padding?: 'base' | 'none';
  onClose: () => void;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<ModalElement | null>(null);
  const onCloseRef = useLatestRef(onClose);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleHide = () => onCloseRef.current();
    el.addEventListener('hide', handleHide);
    return () => el.removeEventListener('hide', handleHide);
  }, [onCloseRef]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const sync = () => {
      if (cancelled) return;
      if (open) {
        el.showOverlay?.();
      } else {
        el.hideOverlay?.();
      }
    };
    if (typeof el.showOverlay === 'function') {
      sync();
    } else if (typeof customElements !== 'undefined') {
      void customElements.whenDefined('s-modal').then(sync);
    }
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <s-modal ref={ref as never} heading={heading} size={size} padding={padding}>
      {open ? children : null}
      {secondaryActions}
      {primaryAction}
    </s-modal>
  );
}
