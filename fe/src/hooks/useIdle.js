import { useEffect, useRef, useState } from 'react';
import { createIdleClock } from '../lib/idle';

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll', 'input'];
const RETURN = ['focus', 'pageshow'];

// True once the customer has been away for the idle limit. While paused (checkout is open)
// it never becomes true, so typed customer details are not lost.
export function useIdle(paused) {
  const [idle, setIdle] = useState(false);
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  useEffect(() => {
    if (idle) return;
    const clock = createIdleClock();
    const check = () => { if (!pausedRef.current && clock.expired()) setIdle(true); };
    const activity = () => {
      // The first movement after a long absence must show the notice, not restart the clock.
      if (!pausedRef.current && clock.expired()) setIdle(true);
      else clock.touch();
    };
    const timer = setInterval(check, 5000);
    ACTIVITY.forEach(name => window.addEventListener(name, activity, { capture: true, passive: true }));
    RETURN.forEach(name => window.addEventListener(name, check));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      ACTIVITY.forEach(name => window.removeEventListener(name, activity, { capture: true }));
      RETURN.forEach(name => window.removeEventListener(name, check));
      document.removeEventListener('visibilitychange', check);
    };
  }, [idle]);

  return idle;
}
