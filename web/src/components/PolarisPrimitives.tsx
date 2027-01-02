import { useEffect, useRef, useState, type ReactNode } from 'react';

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

export function PolarisSelect({
  id,
  label,
  labelAccessibilityVisibility,
  value,
  disabled,
  options,
  onChange,
}: {
  id?: string;
  label: string;
  labelAccessibilityVisibility?: 'visible' | 'exclusive';
  value: string;
  disabled?: boolean;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const ref = useRef<ValueElement | null>(null);
  const onChangeRef = useLatestRef(onChange);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleChange = (e: Event) => {
      const next = (e.currentTarget as ValueElement).value ?? '';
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
    if (el && el.value !== value) {
      el.value = value;
    }
  }, [value, options]);

  return (
    <s-select
      ref={ref as never}
      id={id}
      label={label}
      labelAccessibilityVisibility={labelAccessibilityVisibility}
      value={value}
      disabled={disabled || undefined}
    >
      {options.map((opt) => (
        <s-option key={opt.value} value={opt.value} selected={opt.value === value || undefined}>
          {opt.label}
        </s-option>
      ))}
    </s-select>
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
