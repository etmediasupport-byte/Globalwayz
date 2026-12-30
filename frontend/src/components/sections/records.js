// What is managed elsewhere in the dashboard, in the shape of the entries of a section.

export const fromFaq = ({ id, question, answer }) => ({ id, title: question, text: answer });
export const fromReview = ({ id, customerName, rating, text }) => ({
  id,
  title: customerName,
  rating,
  text,
});
export const fromDocument = ({ id, name, description, isRequired }) => ({
  id,
  title: name,
  text: description,
  isRequired,
});
export const fromField = ({ id, label, helpText, isRequired }) => ({
  id,
  title: label,
  text: helpText,
  isRequired,
});
