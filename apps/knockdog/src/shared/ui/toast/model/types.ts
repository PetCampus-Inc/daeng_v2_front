import type {
  ToastShape,
  ToastPosition,
  ToastType,
  ToastTitlePart,
  ToastIcon,
} from '@knockdog/bridge-core';
import type { ReactNode } from 'react';
import type { ToastStore } from './store';

interface ToastAction {
  label: string;
  onSelect: () => void;
  /** 버튼 글자색 등을 바꿀 때 (기본은 밝은 회색) */
  className?: string;
}

/**
 * 웹 로컬 Toast Item
 */
export type ToastItem = {
  action?: ToastAction;
  id: string;
  title?: ReactNode;
  description?: string;
  duration: number;
  /** true면 옆으로 밀어서 닫을 수 없다 */
  isSwipeDisabled?: boolean;
  className?: string;
  shape?: ToastShape;
  type?: ToastType;
  icon?: ToastIcon;
  iconAccent?: boolean;
  open: boolean;
  onOpen?: () => void;
  onClose?: () => void;
};

export type Store = ToastStore;

/**
 * Toast 옵션 - 웹과 앱 모두에서 사용
 * toast() 함수로 호출할 때 사용
 * title은 웹에서 ReactNode 하이라이트 가능, 네이티브는 string/titleParts 전송
 */
export type ToastOptions = {
  action?: ToastAction;
  id?: string;
  title?: ReactNode;
  /** 네이티브 bridge 전송용. title이 ReactNode일 때 사용 */
  nativeTitle?: string;
  /** 네이티브 accent 하이라이트용. 있으면 titleParts로 렌더 */
  titleParts?: ToastTitlePart[];
  description?: string;
  duration?: number;
  /** 앱에서도 네이티브 토스트 대신 웹 토스트를 그린다. 앱 토스트가 못 그리는 모양일 때 쓴다. */
  isWebOnly?: boolean;
  /** 웹 토스트를 옆으로 밀어서 닫지 못하게 한다 */
  isSwipeDisabled?: boolean;
  className?: string;
  shape?: ToastShape;
  type?: ToastType;
  /** 네이티브 선행 아이콘 (웹 InfoLine 대응) */
  icon?: ToastIcon;
  /** true면 네이티브 아이콘을 text-accent로 렌더 */
  iconAccent?: boolean;
  position?: ToastPosition;
  viewportClassName?: string;
  onOpen?: () => void;
  onClose?: () => void;
};

export type ToastDefaults = Omit<ToastOptions, 'id' | 'position' | 'viewportClassName' | 'onOpen' | 'onClose'>;
