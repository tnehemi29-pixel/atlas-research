/** Survey text and options shared by the browser form and the server
 * validation. No server imports here: this module ships to the client. */

/** Survey questions, each tied to one thing the beta is meant to measure. */
export const SURVEY_QUESTIONS = {
  comprehension: 'How well did you understand what the estimated value per share means? (1–5)',
  independence: 'Could you research a company on your own, without help?',
  valuationExplain: 'In a sentence, what does “What You Have to Believe” tell you?',
  mostUseful: 'Which part did you use most?',
  confusing: 'What confused you, if anything?',
  wanted: 'What did you look for that wasn’t there?',
  aiUseful: 'If you used the research assistant, how useful was it? (1–5)',
} as const;

export const MOST_USEFUL_OPTIONS = [
  'Overview',
  'Financials',
  'Valuation',
  'What you have to believe',
  'Peers',
  'Risks',
  'Ask AI',
  'Learn',
] as const;
