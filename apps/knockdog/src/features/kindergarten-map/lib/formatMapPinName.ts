const MAX_CHARACTERS_PER_LINE = 7;
const MAX_LINES = 2;

/** 핀 이름을 한 줄 7글자(공백 제외), 최대 2줄로 나누고 넘치면 말줄임표를 붙인다. */
function formatMapPinName(name: string): string {
  const words = name.trim().split(/\s+/u);
  const lines: string[] = [];
  let line = '';
  let lineLength = 0;

  for (const word of words) {
    const characters = Array.from(word);
    if (line && lineLength + characters.length > MAX_CHARACTERS_PER_LINE) {
      lines.push(line);
      line = '';
      lineLength = 0;
    }

    for (let start = 0; start < characters.length; start += MAX_CHARACTERS_PER_LINE) {
      const chunk = characters.slice(start, start + MAX_CHARACTERS_PER_LINE);
      if (start > 0) {
        lines.push(line);
        line = '';
      }
      line = line ? `${line} ${chunk.join('')}` : chunk.join('');
      lineLength = Array.from(line.replace(/ /gu, '')).length;
      if (lines.length >= MAX_LINES) return `${lines.slice(0, MAX_LINES).join('\n')}…`;
    }
  }

  if (line) lines.push(line);
  return lines.join('\n');
}

export { formatMapPinName };
