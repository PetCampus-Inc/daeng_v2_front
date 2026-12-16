interface AttendanceSnack {
  id: string;
  name: string;
}

function toAttendanceSnack(value: unknown): AttendanceSnack | null {
  if (!value || typeof value !== 'object') return null;

  const record = value as Record<string, unknown>;
  const id = record.id ?? record.snackId;
  const name = record.name ?? record.snack ?? record.content ?? record.label;
  if ((typeof id !== 'number' && typeof id !== 'string') || typeof name !== 'string') return null;

  const trimmed = name.trim();
  if (!trimmed) return null;

  return { id: String(id), name: trimmed };
}

function toAttendanceSnacks(data: unknown): AttendanceSnack[] {
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const list = Array.isArray(data)
    ? data
    : Array.isArray(record?.items)
      ? record.items
      : Array.isArray(record?.snacks)
        ? record.snacks
        : Array.isArray(record?.content)
          ? record.content
          : [];

  return list
    .map(toAttendanceSnack)
    .filter((item): item is AttendanceSnack => item != null)
    .slice(0, 30);
}

export { toAttendanceSnack, toAttendanceSnacks };
export type { AttendanceSnack };
