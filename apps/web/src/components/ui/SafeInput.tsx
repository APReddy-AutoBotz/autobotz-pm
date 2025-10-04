import * as React from 'react';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
};

export const SafeInput = React.forwardRef<HTMLInputElement, Props>(function SafeInput(
  { value, onChange, ...rest }, 
  ref
) {
  const val = typeof value === 'string' ? value : String(value ?? '');
  return (
    <input
      ref={ref}
      {...rest}
      value={val}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
});