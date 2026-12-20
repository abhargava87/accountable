import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isBackendDown, setBackendDown, useBackendDown } from './backendStatus';

afterEach(() => {
  setBackendDown(false);
});

describe('backend status', () => {
  it('starts with the backend up', () => {
    expect(isBackendDown()).toBe(false);
  });

  it('is down once it is reported down, and up again once it is reported up', () => {
    setBackendDown(true);
    expect(isBackendDown()).toBe(true);
    setBackendDown(false);
    expect(isBackendDown()).toBe(false);
  });

  it('tells a mounted component when the backend goes down and comes back', () => {
    const { result } = renderHook(() => useBackendDown());
    expect(result.current).toBe(false);

    act(() => setBackendDown(true));
    expect(result.current).toBe(true);

    act(() => setBackendDown(false));
    expect(result.current).toBe(false);
  });

  it('does not re-render a component when the state is reported again unchanged', () => {
    const renders = vi.fn();
    renderHook(() => {
      renders();
      return useBackendDown();
    });
    expect(renders).toHaveBeenCalledTimes(1);

    act(() => setBackendDown(false));
    expect(renders).toHaveBeenCalledTimes(1);
  });

  it('stops telling a component once it has unmounted', () => {
    const renders = vi.fn();
    const { unmount } = renderHook(() => {
      renders();
      return useBackendDown();
    });
    unmount();
    const rendersBefore = renders.mock.calls.length;

    act(() => setBackendDown(true));
    expect(renders).toHaveBeenCalledTimes(rendersBefore);
  });

  it('reports the backend as up when the page is rendered on the server', () => {
    function Probe() {
      return createElement('p', null, useBackendDown() ? 'down' : 'up');
    }
    setBackendDown(true);
    expect(renderToString(createElement(Probe))).toBe('<p>up</p>');
  });
});
