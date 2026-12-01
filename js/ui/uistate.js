// Short-lived screen state (filters, drafts). Never saved, so it never touches your data.
export const ui = {
  libFilter: 'All',
  libSearch: '',
  histFilter: 'All',
  whyOpen: {},          // exId -> true
  sessionDraft: null,   // the session being edited (copy)
  sessionIsNew: false,
  measureDate: null,
  summaryId: null,
  lockError: '',
  encError: '',
  encChange: false,
  updDismissed: false
};
