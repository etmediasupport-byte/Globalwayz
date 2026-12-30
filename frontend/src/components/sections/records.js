// What is managed elsewhere in the dashboard, in the shape of the entries of a section.

/** Answers from before the text editor have no html. */
export const fromFaq = ({ id, question, answer, answerHtml }) => ({
  id,
  title: question,
  text: answer,
  html: answerHtml,
});
export const fromStep = ({ stepNumber, description, ...step }) => ({
  ...step,
  number: stepNumber,
  text: description,
});
export const fromReview = ({ customerName, ...review }) => ({ ...review, title: customerName });
export const fromDocument = ({ name, description, acceptedFormats, sampleFile, ...document }) => ({
  ...document,
  title: name,
  text: description,
  formats: acceptedFormats,
  sample: sampleFile,
});
export const fromField = ({ id, label, helpText, isRequired }) => ({
  id,
  title: label,
  text: helpText,
  isRequired,
});
