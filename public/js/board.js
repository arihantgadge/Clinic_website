// Change what is printed, and print it.
const form = document.querySelector('.board-tools');
form.addEventListener('change', () => form.submit());
document.querySelector('[data-print]').addEventListener('click', () => print());
