import { Suspense } from 'react';

import { DogNeighbors } from '@features/dog-neighbors';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DogNeighbors />
    </Suspense>
  );
}
