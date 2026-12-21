// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const requests = vi.hoisted(() => [] as { visible: boolean }[]);
const bridge = vi.hoisted(() => ({
  request: (_method: string, params: { visible: boolean }) => {
    requests.push(params);
    return Promise.resolve({ visible: params.visible });
  },
}));
vi.mock('@shared/lib/bridge', () => ({ useBridge: () => bridge }));
vi.mock('@shared/lib/device', () => ({ isNativeWebView: () => true }));

import { useForcedUpdateStore } from '@shared/store/forcedUpdateStore';

import { useRequiredTermsConsentOverlayStore } from '../model/requiredTermsConsentOverlayStore';
import { useSyncRequiredTermsOverlay } from './useSyncRequiredTermsOverlay';

/** 약관 화면: 업데이트가 필요하면 닫혀 있다가 풀리면 열린다. */
function Terms() {
  const isUpdateRequired = useForcedUpdateStore((state) => state.isRequired);
  useSyncRequiredTermsOverlay(!isUpdateRequired);
  return null;
}

function UpdateDialog() {
  useSyncRequiredTermsOverlay(true);
  return null;
}

function Screen() {
  const isUpdateRequired = useForcedUpdateStore((state) => state.isRequired);
  return (
    <>
      <Terms />
      {isUpdateRequired ? <UpdateDialog /> : null}
    </>
  );
}

describe('탭바 숨김', () => {
  afterEach(() => {
    cleanup();
    requests.length = 0;
    useForcedUpdateStore.setState({ isRequired: false });
  });

  test('업데이트 창이 닫혀도 약관 화면이 열려 있으면 탭바를 되살리지 않는다', async () => {
    useForcedUpdateStore.setState({ isRequired: true });
    render(<Screen />);

    await act(async () => useForcedUpdateStore.setState({ isRequired: false }));

    expect(requests.at(-1)?.visible).toBe(false);
    expect(useRequiredTermsConsentOverlayStore.getState().isBlockingOverlayOpen).toBe(true);
  });

  test('약관 화면이 열린 채 탭으로 복귀하면 탭바를 다시 숨긴다', async () => {
    render(<Terms />);
    requests.length = 0;

    await act(async () => {
      window.dispatchEvent(new Event('knockdog:native-tab-focus'));
    });

    expect(requests.at(-1)?.visible).toBe(false);
  });

  test('마지막 오버레이가 닫히면 탭바를 되살린다', async () => {
    useForcedUpdateStore.setState({ isRequired: true });
    const view = render(<Screen />);

    await act(async () => view.unmount());
    useForcedUpdateStore.setState({ isRequired: false });
    let terms: ReturnType<typeof render> | undefined;
    await act(async () => {
      terms = render(<Terms />);
    });
    await act(async () => terms?.unmount());

    expect(requests.at(-1)?.visible).toBe(true);
    expect(useRequiredTermsConsentOverlayStore.getState().isBlockingOverlayOpen).toBe(false);
  });
});
