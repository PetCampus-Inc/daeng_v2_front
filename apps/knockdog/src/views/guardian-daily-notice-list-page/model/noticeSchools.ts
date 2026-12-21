import type { GuardianSchoolConnection } from '@entities/guardian-home';
import { addMonths, getKstDateParts } from '@shared/lib/calendar-date';

export const sortNoticeSchools = (connections: GuardianSchoolConnection[]) => {
  const sorted = connections
    .filter((item) => item.status === 'approved' || item.status === 'disconnected')
    .sort((left, right) => {
      if (!left.disconnectedAt) return right.disconnectedAt ? -1 : 0;
      if (!right.disconnectedAt) return 1;
      return right.disconnectedAt.getTime() - left.disconnectedAt.getTime();
    });
  return sorted.filter((school, index) => sorted.findIndex((item) => item.schoolId === school.schoolId) === index);
};

const toMonth = (date: Date) => {
  const { year, month } = getKstDateParts(date);
  return new Date(year, month - 1, 1);
};

export const getNoticeMonths = (school: GuardianSchoolConnection, history: GuardianSchoolConnection[], today: Date) => {
  const periods = history.filter(
    (item) =>
      item.schoolId === school.schoolId &&
      item.connectedAt &&
      (item.status === 'approved' || item.status === 'disconnected')
  );
  const months = new Set<number>();
  const current = toMonth(today);
  for (const period of periods.length ? periods : [school]) {
    const end = toMonth(period.disconnectedAt ?? today);
    const start = toMonth(
      (periods.length ? period.connectedAt : (school.firstConnectedAt ?? school.connectedAt)) ?? end
    );
    for (let month = start; month <= end && month <= current; month = addMonths(month, 1)) months.add(month.getTime());
  }
  const available = [...months].sort((left, right) => left - right).map((time) => new Date(time));
  const target = school.disconnectedAt ? toMonth(school.lastAttendedDate ?? school.disconnectedAt) : current;
  if (!available.length) available.push(target > current ? current : target);
  const initial = available.find((month) => month.getTime() === target.getTime()) ?? available[available.length - 1]!;
  return { available, initial };
};
