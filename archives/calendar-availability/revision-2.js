function solve(window, meetings, minimum) {
  if (meetings.length === 0) {
    return window[1] - window[0] >= minimum ? [window] : [];
  }

  meetings.sort((a, b) => a[0] - b[0]);
  const mergedMeetings = [];
  let [prevStart, prevEnd] = meetings[0];

  for (let i = 1; i < meetings.length; i++) {
    const [start, end] = meetings[i];
    if (start <= prevEnd) {
      prevEnd = Math.max(prevEnd, end);
    } else {
      mergedMeetings.push([prevStart, prevEnd]);
      [prevStart, prevEnd] = [start, end];
    }
  }
  mergedMeetings.push([prevStart, prevEnd]);

  const gaps = [];
  let cursor = window[0];

  for (const [start, end] of mergedMeetings) {
    const clippedStart = Math.max(start, window[0]);
    const clippedEnd = Math.min(end, window[1]);
    if (clippedStart >= clippedEnd) continue;

    if (clippedStart - cursor >= minimum) {
      gaps.push([cursor, clippedStart]);
    }
    cursor = clippedEnd;
  }

  if (window[1] - cursor >= minimum) {
    gaps.push([cursor, window[1]]);
  }

  return gaps;
}