import { useRef, useEffect } from 'react';

export function useMountGuard(name: string) {
  const mounts = useRef(0);
  useEffect(() => {
    mounts.current += 1;
    if (mounts.current > 3) {
      // eslint-disable-next-line no-console
      console.warn(`[MountGuard] ${name} re-mounted ${mounts.current} times`);
    }
  });
}