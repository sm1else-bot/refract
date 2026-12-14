function solve(window, meetings, minimum) {
  // Clip meetings to the working window and filter out zero-length meetings
  const clippedMeetings = meetings
    .map(([start, end]) => [
      Math.max(start, window[0]),
      Math.min(end, window[1])
    ])
    .filter(([start, end]) => start < end);

  // Sort meetings by start time
  clippedMeetings.sort((a, b) => a[0] - b[0]);

  // Merge overlapping or touching meetings
  const mergedMeetings = [];
  for (const [start, end] of clippedMeetings) {
    if (mergedMeetings.length === 0) {
      mergedMeetings.push([start, end]);
    } else {
      const lastMeeting = mergedMeetings[mergedMeetings.length - 1];
      if (start <= lastMeeting[1]) {
        // Merge overlapping or touching meetings
        lastMeeting[1] = Math.max(lastMeeting[1], end);
      } else {
        mergedMeetings.push([start, end]);
      }
    }
  }

  // Find gaps between meetings and the window boundaries
  const gaps = [];
  let cursor = window[0];
  for (const [start, end] of mergedMeetings) {
    if (start - cursor >= minimum) gaps.push([cursor, start]);
    cursor = end;
  }
  if (window[1] - cursor >= minimum) gaps.push([cursor, window[1]]);

  return gaps;
}