import * as React from 'react';

/**
 * A text input that:
 * - always treats value as string,
 * - never lets parents reset it unless the `initial` prop changes.
 */
export function useStableText(initial: string) {
  const [v, setV] = React.useState<string>(initial ?? '');
  const first = React.useRef(true);
  const prev = React.useRef(initial ?? '');
  
  React.useEffect(() => {
    if (first.current) { 
      first.current = false; 
      return; 
    }
    if (prev.current !== (initial ?? '')) {
      prev.current = initial ?? '';
      setV(initial ?? '');
    }
  }, [initial]);
  
  return [v, setV] as const;
}

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'|'onChange'|'defaultValue'> & {
  initial?: string;
  onValue?: (s: string) => void;
};

export const StableInput = React.forwardRef<HTMLInputElement, Props>(function StableInput(
  { initial = '', onValue, ...rest }, 
  ref
) {
  const [v, setV] = useStableText(initial);
  
  return (
    <input
      ref={ref}
      {...rest}
      value={v}
      onChange={(e) => {
        const s = e.currentTarget.value ?? '';
        setV(s);
        onValue?.(s);
      }}
    />
  );
});