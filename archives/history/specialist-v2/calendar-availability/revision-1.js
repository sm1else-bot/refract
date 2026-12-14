function solve(window, meetings, minimum) {
  // Sort meetings by start time
  meetings.sort((a, b) => a[0] - b[0]);

  // Initialize gaps array and cursor
  const gaps = [];
  let cursor = window[0];

  // Iterate through each meeting
  for (const [start, end] of meetings) {
    // Check if there is a gap between the current cursor and the start of the meeting
    if (start - cursor > minimum) {
      gaps.push([cursor, start]);
    }
    // Update cursor to the end of the current meeting
    cursor = end;
  }

  // Check if there is a gap between the last meeting and the end of the window
  if (window[1] - cursor > minimum) {
    gaps.push([cursor, window[1]]);
  }

  // Return the gaps array
  return gaps;
}