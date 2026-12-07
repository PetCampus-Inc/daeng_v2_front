/**
 * V4 / Icon / close (선 X). 선 두께 1.75px는 크기와 상관없이 고정(vectorEffect)이라
 * 18px(원형 버튼)와 24px(상단 헤더)를 한 파일로 쓴다. 색은 className(text-*)으로 지정한다.
 */
export function CloseStroke(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width='24' height='24' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg' {...props}>
      <path
        d='M18 6L6 18'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
      <path
        d='M6 6L18 18'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  );
}
