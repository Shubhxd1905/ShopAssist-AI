import React from 'react';

/**
 * SuggestedQuestions
 * Renders a row of quick-action chips that pre-fill a question.
 * Props:
 *   questions — array of string questions
 *   onSelect  — callback(questionString) called when chip is clicked
 */

const DEFAULT_QUESTIONS = [
  'Where is my order?',
  'What is your refund policy?',
  'How can I return a product?',
  'What payment methods are accepted?',
];

function SuggestedQuestions({ questions = DEFAULT_QUESTIONS, onSelect }) {
  return (
    <div className="px-4 py-2 flex flex-wrap gap-2">
      {questions.map((q) => (
        <button
          key={q}
          onClick={() => onSelect(q)}
          className="text-xs text-emerald-300 bg-emerald-900/30 hover:bg-emerald-800/50 border border-emerald-700/50 hover:border-emerald-500/70 px-3 py-1.5 rounded-full transition-all duration-150 hover:shadow-sm hover:shadow-emerald-900/40 active:scale-95"
        >
          {q}
        </button>
      ))}
    </div>
  );
}

export default SuggestedQuestions;
