function solve(window, meetings, minimum) {
  // Check if there are no meetings in the window
  if (meetings.length === 0) {
    // If the window is large enough, return the window as the only gap
    return window[1] - window[0] >= minimum ? [window] : [];
  }

  // Sort meetings by start time
  meetings.sort((a, b) => a[0] - b[0]);
  const mergedMeetings = [];
  let [prevStart, prevEnd] = meetings[0];

  // Merge overlapping or touching meetings
  for (let i = 1; i < meetings.length; i++) {
    const [start, end] = meetings[i];
    if (start <= prevEnd) {
      // Merge overlapping or touching meetings
      prevEnd = Math.max(prevEnd, end);
    } else {
      // Add the merged meeting to the list
      mergedMeetings.push([prevStart, prevEnd]);
      [prevStart, prevEnd] = [start, end];
    }
  }
  // Add the last merged meeting to the list
  mergedMeetings.push([prevStart, prevEnd]);

  const gaps = [];
  let cursor = window[0];

  // Find gaps between merged meetings within the window
  for (const [start, end] of mergedMeetings) {
    // Clip the meeting to the window
    const clippedStart = Math.max(start, window[0]);
    const clippedEnd = Math.min(end, window[1]);
    // Ignore zero-length meetings
    if (clippedStart >= clippedEnd) continue;

    // Check if there is a gap before the current meeting
    if (clippedStart - cursor >= minimum) {
      // Add the gap to the list
      gaps.push([cursor, clippedStart]);
    }
    // Move the cursor to the end of the current meeting
    cursor = clippedEnd;
  }

  // Check if there is a gap after the last meeting
  if (window[1] - cursor >= minimum) {
    // Add the gap to the list
    gaps.push([cursor, window[1]]);
  }

  // Return the list of gaps
  return gaps;
}