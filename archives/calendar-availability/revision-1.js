function solve(window, meetings, minimum) {
  meetings.sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let cursor = window[0];

  for (const [start, end] of meetings) {
    if (start - cursor > minimum) {
      gaps.push([cursor, start]);
    }
    cursor = end;
  }

  if (window[1] - cursor > minimum) {
    gaps.push([cursor, window[1]]);
  }

  return gaps;
}