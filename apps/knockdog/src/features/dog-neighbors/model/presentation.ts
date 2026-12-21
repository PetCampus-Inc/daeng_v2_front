const formatNeighborName = (name: string) => {
  const characters = Array.from(name);
  return characters.length > 5 ? `${characters.slice(0, 5).join('')}…` : name;
};

const toNeighborTimestamp = (date: string) => Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(date) ? date : `${date}+09:00`);

const formatNeighborTime = (timestamp: number) => {
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (!Number.isFinite(minutes) || minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  return `${Math.floor(minutes / 60)}시간 전`;
};

export { formatNeighborName, formatNeighborTime, toNeighborTimestamp };
