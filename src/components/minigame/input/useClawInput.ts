'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useClawStore } from '../game/store';

const KEY_DIRECTIONS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
};

function directionFromKeys(keys: Set<string>) {
  let x = 0;
  let z = 0;
  if (keys.has('left')) x -= 1;
  if (keys.has('right')) x += 1;
  if (keys.has('up')) z -= 1;
  if (keys.has('down')) z += 1;
  return { x, z };
}

export function useClawInput(onAction: () => void) {
  const setClawDirection = useClawStore((state) => state.setClawDirection);
  const onActionRef = useRef(onAction);
  const keysRef = useRef(new Set<string>());
  const pointerRef = useRef({ x: 0, z: 0 });

  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  const publish = useCallback(() => {
    const pointer = pointerRef.current;
    const fromKeys = directionFromKeys(keysRef.current);
    const direction = pointer.x !== 0 || pointer.z !== 0 ? pointer : fromKeys;
    setClawDirection(direction.x, direction.z);
  }, [setClawDirection]);

  const releasePointer = useCallback(() => {
    pointerRef.current = { x: 0, z: 0 };
    publish();
  }, [publish]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEY_DIRECTIONS[event.key.toLowerCase()];
      if (direction) {
        event.preventDefault();
        keysRef.current.add(direction);
        publish();
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        onActionRef.current();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const direction = KEY_DIRECTIONS[event.key.toLowerCase()];
      if (!direction) return;
      keysRef.current.delete(direction);
      publish();
    };

    const onBlur = () => {
      keysRef.current.clear();
      releasePointer();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
    };
  }, [publish, releasePointer]);

  const bindDirection = (x: number, z: number) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      pointerRef.current = { x, z };
      publish();
    },
    onPointerUp: () => {
      releasePointer();
    },
    onPointerCancel: () => {
      releasePointer();
    },
    onPointerLeave: () => {
      if (pointerRef.current.x !== x || pointerRef.current.z !== z) return;
      releasePointer();
    },
  });

  return { bindDirection };
}
