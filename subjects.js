/* Stride: subject lists per JAMB course, shared by the sign-up page and the app.
   Hardcoded: a student only ever sees their own course's list.
   STRIDE_LOCKED = subjects that cannot be removed for that course. */
window.STRIDE_GROUPS = {
  sciences: ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Agricultural Science', 'Further Maths', 'Geography', 'Computer Studies'],
  arts: ['English', 'Literature', 'Government', 'CRS / IRS', 'History', 'Economics', 'French', 'Fine Arts', 'Music', 'Yoruba', 'Igbo', 'Hausa'],
  commerce: ['English', 'Mathematics', 'Economics', 'Accounting', 'Commerce', 'Government', 'Business Studies', 'Geography']
};
window.STRIDE_LOCKED = {
  sciences: ['English', 'Mathematics'],
  commerce: ['English', 'Mathematics'],
  arts: ['English']
};
window.STRIDE_DEFAULT_COMBO = {
  sciences: ['English', 'Mathematics', 'Physics', 'Chemistry'],
  arts: ['English', 'Literature', 'Government', 'CRS / IRS'],
  commerce: ['English', 'Mathematics', 'Economics', 'Accounting']
};
