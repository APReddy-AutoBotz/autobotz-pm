import * as React from 'react';

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
};

export const SafeTextarea = React.forwardRef<HTMLTextAreaElement, Props>(function SafeTextarea(
  { value, onChange, ...rest }, 
  ref
) {
  const val = typeof value === 'string' ? value : String(value ?? '');
  return (
    <textarea
      ref={ref}
      {...rest}
      value={val}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
});