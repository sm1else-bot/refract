function solve(window, meetings, minimum) {
  // Clip meetings to the working window and merge overlaps and touching meetings
  const clippedMeetings = [];
  let prevStart = window[0];
  let prevEnd = window[0];

  // Sort meetings by start time
  meetings.sort((a, b) => a[0] - b[0]);

  for (const [start, end] of meetings) {
    // Clip the meeting to the working window
    const clippedStart = Math.max(start, window[0]);
    const clippedEnd = Math.min(end, window[1]);

    // Ignore zero-length meetings
    if (clippedStart >= clippedEnd) continue;

    // Merge overlaps and touching meetings
    if (clippedStart <= prevEnd) {
      prevEnd = Math.max(prevEnd, clippedEnd);
    } else {
      clippedMeetings.push([prevStart, prevEnd]);
      prevStart = clippedStart;
      prevEnd = clippedEnd;
    }
  }

  // Add the last meeting
  clippedMeetings.push([prevStart, prevEnd]);

  // Initialize gaps array and cursor
  const gaps = [];
  let cursor = window[0];

  // Iterate through each clipped meeting
  for (const [start, end] of clippedMeetings) {
    // Check if there is a gap between the current cursor and the start of the meeting
    if (start - cursor >= minimum) {
      gaps.push([cursor, start]);
    }
    // Update cursor to the end of the current meeting
    cursor = end;
  }

  // Check if there is a gap between the last meeting and the end of the window
  if (window[1] - cursor >= minimum) {
    gaps.push([cursor, window[1]]);
  }

  // Return the gaps array
  return gaps;
}